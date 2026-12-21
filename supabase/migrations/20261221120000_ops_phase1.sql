-- Phase 1: Shico AI Operations Hub
-- Additive, idempotent-friendly migration. All ops_* tables are staff-only.
-- Public/client users (anon + authenticated non-staff) must never read or write these rows.

create schema if not exists private;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- JWT helpers (app_metadata only — never user_metadata, which is user-editable)
-- ---------------------------------------------------------------------------

create or replace function private.ops_company_id()
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select nullif(
    ((select auth.jwt()) -> 'app_metadata' ->> 'company_id'),
    ''
  )::uuid;
$$;

create or replace function private.is_ops_staff()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and ((select auth.jwt()) -> 'app_metadata' ->> 'role') in ('staff', 'admin')
    and private.ops_company_id() is not null;
$$;

revoke all on function private.ops_company_id() from public, anon;
revoke all on function private.is_ops_staff() from public, anon;
grant execute on function private.ops_company_id() to authenticated;
grant execute on function private.is_ops_staff() to authenticated;

-- Stable Shico Distributors CC tenant id (keep in sync with lib/ops/constants.ts)
-- 8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.ops_jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  title text not null,
  client_name text not null,
  suburb_or_site text not null,
  aliases text[] not null default '{}',
  status text not null default 'active',
  created_at timestamptz not null default now(),
  constraint ops_jobs_status_check check (status in ('active', 'on_hold', 'completed', 'archived')),
  constraint ops_jobs_title_len check (char_length(title) between 1 and 200),
  constraint ops_jobs_client_len check (char_length(client_name) between 1 and 200),
  constraint ops_jobs_site_len check (char_length(suburb_or_site) between 1 and 200)
);

create table if not exists public.ops_voice_notes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  job_id uuid references public.ops_jobs (id) on delete set null,
  source text not null,
  audio_url text,
  transcript text,
  routing_confidence numeric(5, 4),
  routing_status text not null,
  created_at timestamptz not null default now(),
  constraint ops_voice_notes_source_check check (source in ('web', 'phone', 'handheld')),
  constraint ops_voice_notes_routing_status_check
    check (routing_status in ('auto_filed', 'needs_tag', 'assigned'))
);

create table if not exists public.ops_job_entries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  job_id uuid not null references public.ops_jobs (id) on delete cascade,
  voice_note_id uuid references public.ops_voice_notes (id) on delete set null,
  category text not null,
  title text not null,
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint ops_job_entries_category_check check (
    category in (
      'site_notes',
      'variations',
      'team_alerts',
      'quotes',
      'methodology',
      'safety_file'
    )
  ),
  constraint ops_job_entries_title_len check (char_length(title) between 1 and 300)
);

create table if not exists public.ops_rate_card_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  item_name text not null,
  category text not null default 'material',
  unit text not null,
  unit_price_zar numeric(12, 2) not null,
  coverage_per_unit numeric(12, 4),
  supplier_source text,
  source_url text,
  last_checked_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint ops_rate_card_items_category_check check (category in ('material', 'labour', 'plant', 'other')),
  constraint ops_rate_card_items_price_check check (unit_price_zar >= 0),
  constraint ops_rate_card_items_name_len check (char_length(item_name) between 1 and 200),
  constraint ops_rate_card_items_company_name_unit unique (company_id, item_name, unit)
);

create table if not exists public.ops_quotes_and_docs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  job_id uuid not null references public.ops_jobs (id) on delete cascade,
  doc_type text not null,
  status text not null default 'draft',
  line_items jsonb not null default '[]'::jsonb,
  materials_zar numeric(12, 2) not null default 0,
  labour_zar numeric(12, 2) not null default 0,
  markup_pct numeric(6, 2) not null default 0,
  vat_zar numeric(12, 2) not null default 0,
  total_zar numeric(12, 2) not null default 0,
  summary_bullets jsonb not null default '[]'::jsonb,
  voice_summary_text text,
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint ops_quotes_doc_type_check check (doc_type in ('quote', 'methodology', 'safety_file')),
  constraint ops_quotes_status_check check (status in ('draft', 'approved')),
  constraint ops_quotes_money_check check (
    materials_zar >= 0 and labour_zar >= 0 and vat_zar >= 0 and total_zar >= 0
  ),
  constraint ops_quotes_markup_check check (markup_pct >= 0 and markup_pct <= 100)
);

create table if not exists public.ops_team_alerts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  job_id uuid references public.ops_jobs (id) on delete set null,
  voice_note_id uuid references public.ops_voice_notes (id) on delete set null,
  message text not null,
  severity text not null default 'info',
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  constraint ops_team_alerts_severity_check check (severity in ('info', 'warning', 'urgent')),
  constraint ops_team_alerts_message_len check (char_length(message) between 1 and 2000)
);

-- ---------------------------------------------------------------------------
-- Indexes (RLS + FK + inbox queries)
-- ---------------------------------------------------------------------------

create index if not exists ops_jobs_company_id_idx on public.ops_jobs (company_id);
create index if not exists ops_jobs_company_status_idx on public.ops_jobs (company_id, status);

create index if not exists ops_voice_notes_company_id_idx on public.ops_voice_notes (company_id);
create index if not exists ops_voice_notes_job_id_idx on public.ops_voice_notes (job_id);
create index if not exists ops_voice_notes_inbox_idx
  on public.ops_voice_notes (company_id, routing_status, created_at desc);

create index if not exists ops_job_entries_company_id_idx on public.ops_job_entries (company_id);
create index if not exists ops_job_entries_job_id_idx on public.ops_job_entries (job_id);
create index if not exists ops_job_entries_job_category_idx on public.ops_job_entries (job_id, category);

create index if not exists ops_rate_card_items_company_id_idx on public.ops_rate_card_items (company_id);

create index if not exists ops_quotes_company_id_idx on public.ops_quotes_and_docs (company_id);
create index if not exists ops_quotes_job_id_idx on public.ops_quotes_and_docs (job_id);

create index if not exists ops_team_alerts_company_id_idx on public.ops_team_alerts (company_id);
create index if not exists ops_team_alerts_company_created_idx
  on public.ops_team_alerts (company_id, created_at desc);
create index if not exists ops_team_alerts_job_id_idx on public.ops_team_alerts (job_id);

-- ---------------------------------------------------------------------------
-- Privileges: never grant ops_* tables to the anon role. authenticated is still gated by RLS.
-- ---------------------------------------------------------------------------

revoke all on table public.ops_jobs from public, anon, authenticated;
revoke all on table public.ops_voice_notes from public, anon, authenticated;
revoke all on table public.ops_job_entries from public, anon, authenticated;
revoke all on table public.ops_rate_card_items from public, anon, authenticated;
revoke all on table public.ops_quotes_and_docs from public, anon, authenticated;
revoke all on table public.ops_team_alerts from public, anon, authenticated;

grant select, insert, update, delete on table public.ops_jobs to authenticated;
grant select, insert, update, delete on table public.ops_voice_notes to authenticated;
grant select, insert, update, delete on table public.ops_job_entries to authenticated;
grant select, insert, update, delete on table public.ops_rate_card_items to authenticated;
grant select, insert, update, delete on table public.ops_quotes_and_docs to authenticated;
grant select, insert, update, delete on table public.ops_team_alerts to authenticated;

-- ---------------------------------------------------------------------------
-- RLS: staff of the same company_id only. No anon policies on purpose.
-- ---------------------------------------------------------------------------

alter table public.ops_jobs enable row level security;
alter table public.ops_jobs force row level security;
alter table public.ops_voice_notes enable row level security;
alter table public.ops_voice_notes force row level security;
alter table public.ops_job_entries enable row level security;
alter table public.ops_job_entries force row level security;
alter table public.ops_rate_card_items enable row level security;
alter table public.ops_rate_card_items force row level security;
alter table public.ops_quotes_and_docs enable row level security;
alter table public.ops_quotes_and_docs force row level security;
alter table public.ops_team_alerts enable row level security;
alter table public.ops_team_alerts force row level security;

drop policy if exists ops_jobs_staff_all on public.ops_jobs;
create policy ops_jobs_staff_all on public.ops_jobs
  for all to authenticated
  using (
    (select private.is_ops_staff())
    and company_id = (select private.ops_company_id())
  )
  with check (
    (select private.is_ops_staff())
    and company_id = (select private.ops_company_id())
  );

drop policy if exists ops_voice_notes_staff_all on public.ops_voice_notes;
create policy ops_voice_notes_staff_all on public.ops_voice_notes
  for all to authenticated
  using (
    (select private.is_ops_staff())
    and company_id = (select private.ops_company_id())
  )
  with check (
    (select private.is_ops_staff())
    and company_id = (select private.ops_company_id())
  );

drop policy if exists ops_job_entries_staff_all on public.ops_job_entries;
create policy ops_job_entries_staff_all on public.ops_job_entries
  for all to authenticated
  using (
    (select private.is_ops_staff())
    and company_id = (select private.ops_company_id())
  )
  with check (
    (select private.is_ops_staff())
    and company_id = (select private.ops_company_id())
  );

drop policy if exists ops_rate_card_items_staff_all on public.ops_rate_card_items;
create policy ops_rate_card_items_staff_all on public.ops_rate_card_items
  for all to authenticated
  using (
    (select private.is_ops_staff())
    and company_id = (select private.ops_company_id())
  )
  with check (
    (select private.is_ops_staff())
    and company_id = (select private.ops_company_id())
  );

drop policy if exists ops_quotes_and_docs_staff_all on public.ops_quotes_and_docs;
create policy ops_quotes_and_docs_staff_all on public.ops_quotes_and_docs
  for all to authenticated
  using (
    (select private.is_ops_staff())
    and company_id = (select private.ops_company_id())
  )
  with check (
    (select private.is_ops_staff())
    and company_id = (select private.ops_company_id())
  );

drop policy if exists ops_team_alerts_staff_all on public.ops_team_alerts;
create policy ops_team_alerts_staff_all on public.ops_team_alerts
  for all to authenticated
  using (
    (select private.is_ops_staff())
    and company_id = (select private.ops_company_id())
  )
  with check (
    (select private.is_ops_staff())
    and company_id = (select private.ops_company_id())
  );

-- Realtime live office pings
alter table public.ops_team_alerts replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'ops_team_alerts'
  ) then
    execute 'alter publication supabase_realtime add table public.ops_team_alerts';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Private storage bucket for raw site audio (never public)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ops-voice-notes',
  'ops-voice-notes',
  false,
  26214400,
  array[
    'audio/webm',
    'audio/wav',
    'audio/x-wav',
    'audio/wave',
    'audio/mpeg',
    'audio/mp3',
    'audio/mp4',
    'audio/m4a',
    'audio/aac',
    'audio/ogg'
  ]::text[]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists ops_voice_notes_storage_select on storage.objects;
create policy ops_voice_notes_storage_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'ops-voice-notes'
    and (select private.is_ops_staff())
    and split_part(name, '/', 1) = (select private.ops_company_id())::text
  );

drop policy if exists ops_voice_notes_storage_insert on storage.objects;
create policy ops_voice_notes_storage_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'ops-voice-notes'
    and (select private.is_ops_staff())
    and split_part(name, '/', 1) = (select private.ops_company_id())::text
  );

drop policy if exists ops_voice_notes_storage_update on storage.objects;
create policy ops_voice_notes_storage_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'ops-voice-notes'
    and (select private.is_ops_staff())
    and split_part(name, '/', 1) = (select private.ops_company_id())::text
  )
  with check (
    bucket_id = 'ops-voice-notes'
    and (select private.is_ops_staff())
    and split_part(name, '/', 1) = (select private.ops_company_id())::text
  );

-- ---------------------------------------------------------------------------
-- Idempotent starter ZAR rate card for Shico (office can edit / auto-learn)
-- ---------------------------------------------------------------------------

insert into public.ops_rate_card_items (
  company_id, item_name, category, unit, unit_price_zar, coverage_per_unit, supplier_source, last_checked_at
) values
  ('8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e', 'Ordinary Portland Cement 50kg', 'material', 'bag', 118.00, 1.0000, 'Starter — verify locally', now()),
  ('8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e', 'Tile adhesive 20kg', 'material', 'bag', 89.00, 4.0000, 'Starter — verify locally', now()),
  ('8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e', 'Drywall partition', 'material', 'm2', 385.00, null, 'Starter — verify locally', now()),
  ('8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e', 'Ceramic wall tiles', 'material', 'm2', 195.00, null, 'Starter — verify locally', now()),
  ('8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e', 'PVA paint 20L', 'material', 'drum', 620.00, 60.0000, 'Starter — verify locally', now()),
  ('8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e', 'Skilled artisan labour', 'labour', 'hour', 280.00, null, 'Starter — verify locally', now()),
  ('8c1a0e2e-6b3f-4d9a-9c7e-1f2a3b4c5d6e', 'General labour', 'labour', 'hour', 145.00, null, 'Starter — verify locally', now())
on conflict (company_id, item_name, unit) do nothing;

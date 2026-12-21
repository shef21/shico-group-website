-- Phase 2: job documents (BOQ / tender / spec) + private storage.
-- Additive. Do not edit the Phase 1 migration. Relies on private.is_ops_staff().

-- ---------------------------------------------------------------------------
-- ops_documents
-- ---------------------------------------------------------------------------

create table if not exists public.ops_documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  job_id uuid not null references public.ops_jobs (id) on delete cascade,
  original_filename text not null,
  storage_path text not null,
  mime_type text not null,
  byte_size integer not null,
  extracted_text text,
  extracted_summary text,
  parsed_boq jsonb not null default '[]'::jsonb,
  status text not null default 'uploaded',
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ops_documents_filename_len check (char_length(original_filename) between 1 and 200),
  constraint ops_documents_mime_len check (char_length(mime_type) between 1 and 120),
  constraint ops_documents_byte_size_check check (byte_size > 0 and byte_size <= 15728640),
  constraint ops_documents_status_check check (
    status in (
      'uploaded',
      'extracting',
      'extracted',
      'quoted',
      'failed',
      'needs_ocr',
      'generated'
    )
  ),
  constraint ops_documents_storage_path_check check (
    storage_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|csv|txt|docx|xlsx|jpg|jpeg|png|webp)$'
  ),
  constraint ops_documents_storage_path_unique unique (storage_path)
);

create index if not exists ops_documents_company_id_idx on public.ops_documents (company_id);
create index if not exists ops_documents_job_id_idx on public.ops_documents (job_id);
create index if not exists ops_documents_job_created_idx
  on public.ops_documents (job_id, created_at desc);

revoke all on table public.ops_documents from public, anon, authenticated;
grant select, insert, update, delete on table public.ops_documents to authenticated;

alter table public.ops_documents enable row level security;
alter table public.ops_documents force row level security;

drop policy if exists ops_documents_staff_all on public.ops_documents;
create policy ops_documents_staff_all on public.ops_documents
  for all to authenticated
  using (
    (select private.is_ops_staff())
    and company_id = (select private.ops_company_id())
  )
  with check (
    (select private.is_ops_staff())
    and company_id = (select private.ops_company_id())
  );

-- ---------------------------------------------------------------------------
-- Private storage bucket for BOQ / tender / methodology PDFs (never public)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ops-documents',
  'ops-documents',
  false,
  15728640,
  array[
    'application/pdf',
    'text/csv',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]::text[]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists ops_documents_storage_select on storage.objects;
create policy ops_documents_storage_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'ops-documents'
    and (select private.is_ops_staff())
    and split_part(name, '/', 1) = (select private.ops_company_id())::text
  );

drop policy if exists ops_documents_storage_insert on storage.objects;
create policy ops_documents_storage_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'ops-documents'
    and (select private.is_ops_staff())
    and split_part(name, '/', 1) = (select private.ops_company_id())::text
  );

drop policy if exists ops_documents_storage_update on storage.objects;
create policy ops_documents_storage_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'ops-documents'
    and (select private.is_ops_staff())
    and split_part(name, '/', 1) = (select private.ops_company_id())::text
  )
  with check (
    bucket_id = 'ops-documents'
    and (select private.is_ops_staff())
    and split_part(name, '/', 1) = (select private.ops_company_id())::text
  );

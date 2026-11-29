-- Portal foundation. Not applied to a hosted project by this migration file alone.
-- Create the first staff user with the dashboard Invite (public signup is off).
-- Then promote them in the Supabase SQL editor, which runs as postgres
-- (auth.uid() is null, so the role lock allows it). Look the user up in
-- auth.users, never treat profiles.email as the source of truth:
--
--   update public.profiles
--   set role = 'admin'
--   where id = (
--     select id from auth.users
--     where email = 'staff@example.com'
--     limit 1
--   );

create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to authenticated;
grant usage on schema private to supabase_auth_admin;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'client' check (role in ('admin', 'client')),
  full_name text not null default '',
  email text,
  phone text,
  created_at timestamptz not null default now(),
  constraint profiles_email_key unique (email),
  constraint profiles_phone_len check (phone is null or char_length(phone) <= 32)
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  job_number text not null,
  title text not null,
  job_type text not null check (job_type in ('epoxy', 'waterproofing', 'tender', 'other')),
  client_user_id uuid references auth.users (id) on delete set null,
  site_name text,
  status text not null default 'draft' check (status in ('draft', 'active', 'completed', 'archived')),
  methodology_path text,
  methodology_filename text,
  current_stage_id uuid,
  last_updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  notes_internal text,
  constraint jobs_job_number_key unique (job_number),
  constraint jobs_site_name_len check (site_name is null or char_length(site_name) <= 120)
);

create table public.job_stages (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  sort_order integer not null,
  name text not null,
  description text,
  estimated_duration text,
  is_hold_point boolean not null default false,
  hold_point_notes text,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed')),
  completed_at date,
  completed_note text,
  completed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint job_stages_job_sort_key unique (job_id, sort_order),
  constraint job_stages_completed_note_len check (
    completed_note is null or char_length(completed_note) <= 280
  )
);

alter table public.jobs
  add constraint jobs_current_stage_id_fkey
  foreign key (current_stage_id)
  references public.job_stages (id)
  on delete set null;

create table public.client_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  full_name text not null default '',
  job_id uuid not null references public.jobs (id) on delete cascade,
  invited_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint client_invites_email_lower check (email = lower(email))
);

create index jobs_client_user_id_idx on public.jobs (client_user_id);
create index job_stages_job_id_idx on public.job_stages (job_id);

create unique index client_invites_open_email_job_key
  on public.client_invites (lower(email), job_id)
  where accepted_at is null;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
      and coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
  );
$$;

create or replace function private.owns_job(target_job_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.jobs
    where id = target_job_id
      and client_user_id = (select auth.uid())
      and status in ('active', 'completed')
  );
$$;

revoke all on function private.is_admin() from public;
revoke all on function private.owns_job(uuid) from public;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.owns_job(uuid) to authenticated;

create or replace function private.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.id is distinct from old.id then
    raise exception 'profile id cannot be changed';
  end if;

  if tg_op = 'UPDATE'
     and old.role is distinct from new.role
     and (select auth.uid()) is not null
     and not private.is_admin() then
    raise exception 'role cannot be changed';
  end if;

  if tg_op = 'INSERT'
     and new.role is distinct from 'client'
     and (select auth.uid()) is not null
     and not private.is_admin() then
    raise exception 'role cannot be set';
  end if;

  return new;
end;
$$;

revoke all on function private.protect_profile_role() from public;

create trigger profiles_protect_role
  before insert or update on public.profiles
  for each row
  execute function private.protect_profile_role();

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role, full_name, email)
  values (
    new.id,
    'client',
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.email, '')
  );
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public;
grant execute on function private.handle_new_user() to supabase_auth_admin;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();

-- profiles.email is a copy of auth.users.email. Clients cannot write it.
create or replace function private.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = nullif(new.email, '')
  where id = new.id;
  return new;
end;
$$;

revoke all on function private.sync_profile_email() from public;
grant execute on function private.sync_profile_email() to supabase_auth_admin;

create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function private.sync_profile_email();

create or replace function private.jobs_current_stage_same_job()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.current_stage_id is not null and not exists (
    select 1
    from public.job_stages
    where id = new.current_stage_id
      and job_id = new.id
  ) then
    raise exception 'current stage does not belong to this job';
  end if;
  return new;
end;
$$;

revoke all on function private.jobs_current_stage_same_job() from public;

create trigger jobs_current_stage_same_job
  before insert or update of current_stage_id on public.jobs
  for each row
  execute function private.jobs_current_stage_same_job();

create or replace function private.jobs_set_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := (select auth.uid());
    new.last_updated_at := now();
  else
    new.created_by := old.created_by;
    new.last_updated_at := now();
  end if;
  return new;
end;
$$;

revoke all on function private.jobs_set_audit() from public;

create trigger jobs_set_audit
  before insert or update on public.jobs
  for each row
  execute function private.jobs_set_audit();

create or replace function private.job_stages_set_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'completed' then
    new.completed_by := (select auth.uid());
  else
    new.completed_by := null;
  end if;
  return new;
end;
$$;

revoke all on function private.job_stages_set_audit() from public;

create trigger job_stages_set_audit
  before insert or update on public.job_stages
  for each row
  execute function private.job_stages_set_audit();

create or replace function private.client_invites_normalize_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.email := lower(new.email);
  return new;
end;
$$;

revoke all on function private.client_invites_normalize_email() from public;

create trigger client_invites_normalize_email
  before insert or update on public.client_invites
  for each row
  execute function private.client_invites_normalize_email();

-- methodology_path must be the object name in the methodologies bucket.
create or replace function private.jobs_delete_methodology_object()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.methodology_path is not null and old.methodology_path <> '' then
    delete from storage.objects
    where bucket_id = 'methodologies'
      and name = old.methodology_path;
  end if;
  return old;
end;
$$;

revoke all on function private.jobs_delete_methodology_object() from public;

create trigger jobs_delete_methodology_object
  after delete on public.jobs
  for each row
  execute function private.jobs_delete_methodology_object();

alter table public.profiles enable row level security;
alter table public.jobs enable row level security;
alter table public.job_stages enable row level security;
alter table public.client_invites enable row level security;

-- FORCE RLS applies even to the table owner. These security definer
-- triggers still work because Supabase's postgres role has BYPASSRLS.
-- Confirm after supabase start:
--   select rolbypassrls from pg_roles where rolname = 'postgres';
alter table public.profiles force row level security;
alter table public.jobs force row level security;
alter table public.job_stages force row level security;
alter table public.client_invites force row level security;

create policy profiles_select
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or (select private.is_admin())
  );

create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy profiles_admin_update
  on public.profiles
  for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy jobs_admin_all
  on public.jobs
  for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy jobs_client_select
  on public.jobs
  for select
  to authenticated
  using (
    client_user_id = (select auth.uid())
    and status in ('active', 'completed')
  );

create policy job_stages_admin_all
  on public.job_stages
  for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy job_stages_client_select
  on public.job_stages
  for select
  to authenticated
  using ((select private.owns_job(job_id)));

create policy client_invites_admin_all
  on public.client_invites
  for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

revoke all on table public.profiles from anon, authenticated;
revoke all on table public.jobs from anon, authenticated;
revoke all on table public.job_stages from anon, authenticated;
revoke all on table public.client_invites from anon, authenticated;

grant select on table public.profiles to authenticated;
grant update (full_name, phone) on table public.profiles to authenticated;

grant select, delete on table public.job_stages to authenticated;
grant insert (
  id,
  job_id,
  sort_order,
  name,
  description,
  estimated_duration,
  is_hold_point,
  hold_point_notes,
  status,
  completed_at,
  completed_note,
  created_at
) on table public.job_stages to authenticated;
grant update (
  sort_order,
  name,
  description,
  estimated_duration,
  is_hold_point,
  hold_point_notes,
  status,
  completed_at,
  completed_note
) on table public.job_stages to authenticated;

grant select, insert, update, delete on table public.client_invites to authenticated;

-- Column grants omit notes_internal. A table-level grant cannot be narrowed
-- by revoking one column, so authenticated never receives that column.
grant select (
  id,
  job_number,
  title,
  job_type,
  client_user_id,
  site_name,
  status,
  methodology_path,
  methodology_filename,
  current_stage_id,
  last_updated_at,
  created_by,
  created_at
) on table public.jobs to authenticated;

grant insert (
  id,
  job_number,
  title,
  job_type,
  client_user_id,
  site_name,
  status,
  methodology_path,
  methodology_filename,
  current_stage_id,
  created_at
) on table public.jobs to authenticated;

grant update (
  job_number,
  title,
  job_type,
  client_user_id,
  site_name,
  status,
  methodology_path,
  methodology_filename,
  current_stage_id
) on table public.jobs to authenticated;

grant delete on table public.jobs to authenticated;

grant select, insert, update, delete on table public.profiles to service_role;
grant select, insert, update, delete on table public.jobs to service_role;
grant select, insert, update, delete on table public.job_stages to service_role;
grant select, insert, update, delete on table public.client_invites to service_role;

comment on column public.jobs.notes_internal is
  'Staff only. Not granted to anon or authenticated. Read and write it with the service role after an admin check.';

comment on column public.profiles.email is
  'Copy of auth.users.email, maintained by trigger. Not updatable by authenticated. Phase 3 must look users up in auth.users.';

comment on column public.jobs.methodology_path is
  'Object name in the methodologies bucket. Deleting the job deletes that object.';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'methodologies',
  'methodologies',
  false,
  20971520,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]::text[]
);

create policy methodologies_admin_select
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'methodologies'
    and (select private.is_admin())
  );

create policy methodologies_admin_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'methodologies'
    and (select private.is_admin())
  );

create policy methodologies_admin_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'methodologies'
    and (select private.is_admin())
  )
  with check (
    bucket_id = 'methodologies'
    and (select private.is_admin())
  );

create policy methodologies_admin_delete
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'methodologies'
    and (select private.is_admin())
  );

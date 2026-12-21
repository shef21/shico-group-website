-- Phase 3: additive alert source + unread index.
-- Does not modify Phase 1 or Phase 2 migrations. RLS stays ENABLE+FORCE from Phase 1.
-- No anon policies.

alter table public.ops_team_alerts
  add column if not exists source text not null default 'manual';

alter table public.ops_team_alerts
  drop constraint if exists ops_team_alerts_source_check;

alter table public.ops_team_alerts
  add constraint ops_team_alerts_source_check
  check (source in ('voice', 'quote', 'methodology', 'safety_file', 'manual'));

create index if not exists ops_team_alerts_company_unread_idx
  on public.ops_team_alerts (company_id, is_read, created_at desc);

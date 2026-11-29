# Client portal setup

Phase 1 added the database migration, Supabase clients, and session refresh.
Phase 2 adds login, the auth callback, the privacy notice, role routing, and
the staff MFA gate. Phase 3 adds admin job create and client invite. Phase 4
adds methodology upload, mock parse, the stage editor, and publish. Phase 5
adds the client job list and job detail. Phase 6 adds staff stage progress
updates on active jobs.

The migration file is in the repo. It has not been applied to a hosted Supabase project.

## Environment

Copy `.env.example` to `.env.local` and fill in real values there. `.env.local` stays on this machine.

| Name | Where it runs |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser and server |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server. Use the dashboard's anon key, or the publishable key if that is what the project shows. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only. Use the service role key, or the secret key if that is what the project shows. |
| `SITE_URL` | Server only. Fixed public origin for invite `redirectTo`. Do not derive this from the request Host header. Invites fail if it is missing and `NEXT_PUBLIC_SITE_URL` is also missing. |
| `NEXT_PUBLIC_SITE_URL` | Optional public copy of that origin. Used only if `SITE_URL` is empty. |
| `OPENAI_API_KEY` | Server only. Leave empty until a live parse is approved. |
| `OPENAI_MODEL` | Optional. Defaults to `gpt-5-mini` in `.env.example`. |

Do not prefix `SUPABASE_SERVICE_ROLE_KEY` or `OPENAI_API_KEY` with `NEXT_PUBLIC_`.

If the URL or anon key is missing, middleware skips Supabase and the marketing site still renders. Unauthenticated portal screens that need a session go to `/portal/login`. Login and privacy still render.

Sessions are stored in Supabase auth cookies. This app does not use browser local storage for them.

## Hosted Auth settings

`supabase/config.toml` is invite-only: public signup is off, email confirmation is on, TOTP MFA is on, and the minimum password length is 12. The local site URL is `http://127.0.0.1:3001`.

The hosted project needs the same settings. Apply them only with Shinolin's OK:

- Auth: disable "Allow new users to sign up"
- Auth: enable "Confirm email"
- Auth: minimum password length 12
- Auth: enable TOTP MFA enroll and verify
- Auth URL configuration: exact site URL and redirect allowlist, including `/portal/auth/callback`. No wildcards.

## Apply the migration

From this folder (`Shico gpt website`), after the Supabase CLI is logged in and the project is linked:

```bash
supabase db push
```

This machine has Supabase CLI 2.24.3. Check `supabase db push --help` before running it. Do not add the `private` schema to the API schemas list in `supabase/config.toml`. That schema holds the admin checks and must stay off the Data API.

FORCE RLS is on. The new-user and email-sync triggers are `security definer` and need the `postgres` role to have `BYPASSRLS` (the Supabase default). After `supabase start`, confirm:

```sql
select rolbypassrls from pg_roles where rolname = 'postgres';
```

That must be `true`.

## First admin

Do not use public signup. Invite the staff user from the Supabase dashboard so `auth.users` and the profile trigger create a row with role `client`. The user must confirm their email, sign in, and verify TOTP at `/portal/mfa`. Unverified authenticator factors grant nothing, and `profiles.role` cannot be set to `admin` until TOTP is verified.

Then, in the Supabase SQL editor, look them up in `auth.users`:

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users
  where email = 'staff@example.com'
  limit 1
);
```

Replace the email with the staff address. The SQL editor runs as postgres, so `auth.uid()` is null and the usual role lock allows this, but the verified-TOTP check still applies. A signed-in client cannot change `role`.

## Access rules

- Clients can read only their own jobs when the status is `active` or `completed`, and the stages on those jobs. They cannot write. RLS uses `private.owns_job()`. The client pages also filter by `client_user_id` and those statuses on the server. Unknown or not-owned job IDs return 404. Drafts are never listed.
- `jobs.notes_internal` is not granted to `anon` or `authenticated`. Selecting it with the user key fails. Staff read and write it later through the service role, after a server-side admin check.
- A client who can read a job can also read `methodology_path`. They still cannot download the file. The `methodologies` bucket is private, and only an admin can read, upload, or delete objects there.
- `jobs.methodology_path` is the object name in that bucket. Do not delete from `storage.objects` in SQL. The admin job-delete server action (`deleteJob`) checks admin on the server, deletes the `jobs` row, then removes that object with the service-role client. If file removal fails, it is logged and the job row stays deleted.
- Staff create jobs at `/portal/admin/jobs/new`. The job number is generated on the server. Jobs stay `draft` until an explicit publish action.
- Staff invite clients from the job page. Existing users are paged through `auth.admin.listUsers` (never `profiles.email`) and linked only when `email_confirmed_at` is set. Lookup errors fail closed. New users get `inviteUserByEmail`. The invite `redirectTo` is `${SITE_URL}/portal/auth/callback`. The invite email template should use `{{ .SiteURL }}/portal/auth/callback?token_hash={{ .TokenHash }}&type=invite`.
- Staff upload a methodology PDF from the admin browser straight into the private `methodologies` bucket (aal2 storage RLS). DOCX is rejected. Do not post the file through a Next.js route. The app cap is 10 MB. After upload the server downloads the object, checks `%PDF`, extracts text, and returns a labelled mock stage proposal. That proposal is not from a live model. Manual stage entry still works.
- `saveStages` is allowed only while the job is `draft`. It does not delete stages or change status on published jobs. Publish is the only path from `draft` to `active`, and it requires at least one saved stage.
- Clients open `/portal/jobs` and `/portal/jobs/[id]`. Those pages never select `notes_internal`, `methodology_path`, or `methodology_filename`, and they never mint signed URLs.
- Staff update stage progress on an `active` job from the job page. Each save sets `pending`, `in_progress`, or `completed`. Completing a stage requires a date. The client-visible note is optional and at most 280 characters. That note is not `notes_internal`. The action uses the signed-in staff client so RLS applies. It does not create or delete stages, and it does not mark the job `completed`.
- Staff can open the file through a signed URL that lasts two minutes. Do not show `methodology_path` in the client UI.
- Helper functions `private.is_admin()` and `private.owns_job(uuid)` read `profiles.role`. They do not read user metadata. `private.is_admin()` also requires JWT `aal` = `aal2`.
- Phase 3 must look users up in `auth.users`, never `profiles.email`, and must not link a user unless `email_confirmed_at` is set.

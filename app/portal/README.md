# Client portal setup

Phase 1 added the database migration, Supabase clients, and session refresh.
Phase 2 adds login, the auth callback, the privacy notice, role routing, and
the staff MFA gate. Phase 3 adds admin job create and client invite.

The migration file is in the repo. It has not been applied to a hosted Supabase project.

## Environment

Copy `.env.example` to `.env.local` and fill in real values there. `.env.local` stays on this machine.

| Name | Where it runs |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser and server |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server. Use the dashboard's anon key, or the publishable key if that is what the project shows. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only. Use the service role key, or the secret key if that is what the project shows. |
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

- Clients can read only their own jobs when the status is `active` or `completed`, and the stages on those jobs. They cannot write.
- `jobs.notes_internal` is not granted to `anon` or `authenticated`. Selecting it with the user key fails. Staff read and write it later through the service role, after a server-side admin check.
- A client who can read a job can also read `methodology_path`. They still cannot download the file. The `methodologies` bucket is private, and only an admin can read, upload, or delete objects there.
- `jobs.methodology_path` is the object name in that bucket. Do not delete from `storage.objects` in SQL. The admin job-delete server action (`deleteJob`) checks admin on the server, deletes the `jobs` row, then removes that object with the service-role client. If file removal fails, it is logged and the job row stays deleted.
- Staff create jobs at `/portal/admin/jobs/new`. The job number is generated on the server. Jobs stay `draft` until a later publish action.
- Staff invite clients from the job page. Existing users are looked up in `auth.users`, never `profiles.email`, and linked only when `email_confirmed_at` is set. New users get `inviteUserByEmail`. The invite email template should use `{{ .SiteURL }}/portal/auth/callback?token_hash={{ .TokenHash }}&type=invite`.
- Helper functions `private.is_admin()` and `private.owns_job(uuid)` read `profiles.role`. They do not read user metadata. `private.is_admin()` also requires JWT `aal` = `aal2`.
- Phase 3 must look users up in `auth.users`, never `profiles.email`, and must not link a user unless `email_confirmed_at` is set.

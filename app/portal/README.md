# Client portal setup

Phase 1 adds the database migration, Supabase clients, and session refresh. It does not add login pages, and it does not change the public homepage.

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

If the URL or anon key is missing, middleware skips Supabase and the marketing site still renders. Portal code that needs Supabase throws until the keys exist.

Sessions are stored in Supabase auth cookies. This app does not use browser local storage for them.

## Apply the migration

From this folder (`Shico gpt website`), after the Supabase CLI is logged in and the project is linked:

```bash
supabase db push
```

This machine has Supabase CLI 2.24.3. Check `supabase db push --help` before running it. Do not add the `private` schema to the API schemas list in `supabase/config.toml`. That schema holds the admin checks and must stay off the Data API.

## First admin

Sign the staff user up once so `auth.users` and the profile trigger create a row with role `client`. Then, in the Supabase SQL editor:

```sql
update public.profiles
set role = 'admin'
where email = 'staff@example.com';
```

Replace the email with the staff address. The SQL editor runs as postgres, so `auth.uid()` is null and the role lock allows this. A signed-in client cannot change `role`.

## Access rules

- Clients can read only their own jobs when the status is `active` or `completed`, and the stages on those jobs. They cannot write.
- `jobs.notes_internal` is not granted to `anon` or `authenticated`. Selecting it with the user key fails. Staff read and write it later through the service role, after a server-side admin check.
- A client who can read a job can also read `methodology_path`. They still cannot download the file. The `methodologies` bucket is private, and only an admin can read, upload, or delete objects there.
- Helper functions `private.is_admin()` and `private.owns_job(uuid)` read `profiles.role`. They do not read user metadata.

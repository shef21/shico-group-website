# Agent brief: Shico client portal

Read this before changing the repo. Shef is the decision maker. Do one phase at a time. Do not start the next phase until he asks.

## What this repository is

This git root is the live marketing site for The Shico Group. GitHub: `shef21/shico-group-website`. The public hero is “Build. Optimize. Scale.”, with the logo and a hero video.

Visitors are served from the `main` branch. Portal work is on `portal-phase-1`. Do not merge into `main` until Shef says so.

Agreed merge point: login, the client job view, and the staff job screen all work on this branch, and the Supabase migration has been applied and the Vercel env keys exist. A merge is what can put code on the public site. It does not, by itself, turn the portal on.

The folder on the Desktop named `Shico Group Website Master`, outside this repo, is an older February copy. Do not edit it. Ignore it.

The app runs on Next.js 15.5.29 (patched Maintenance LTS) with React 19. Do not jump to Next 16 unless Shef asks.

## What is being built

A client portal at `/portal` for Shico Distributors CC, trading as Shico Projects and Constructors (Durban: epoxy flooring, roof waterproofing and repairs, and construction tenders).

The public marketing site stays “The Shico Group” (construction, software, consulting, media). Do not rewrite those pages. The portal privacy notice names Shico Distributors CC as the responsible party.

Version 1 only. Do not build photos, WhatsApp, invoices, chat, SMS, or automatic site-progress detection. Do not create sample data.

## Decisions already made

- Saving stages keeps a job `draft`. A separate publish action sets `active`. Clients see only `active` and `completed` jobs.
- Methodology files go straight from the admin browser into the private `methodologies` bucket (PDF only, 10 MB app cap). Do not post the file through a Next.js route. The server downloads it later and extracts text.
- `jobs.notes_internal` is not granted to `anon` or `authenticated`. Staff read and write it only in a server action that has confirmed `admin`, using the service role.
- A client who can read a job can still see `methodology_path`. Storage policies block the download. Do not show the path or the file in the client UI.
- Do not call OpenAI until Shef has just agreed to a paid test. Until then, parsing returns a labelled sample fixture and must say the stages are not from the uploaded file. Manual stage entry still works. Default model is `gpt-5-mini`, overridable with `OPENAI_MODEL`.
- `private.is_admin()` and `private.owns_job()` read `profiles.role`. Never use `user_metadata` for authorization. Do not add the `private` schema to the Data API schemas in `supabase/config.toml`.
- `private.is_admin()` also requires JWT `aal` = `aal2`. Unverified TOTP factors grant nothing. `profiles.role` cannot be set to `admin` until that user has a verified TOTP factor. Staff without MFA go to `/portal/mfa`, not into `/portal/admin`.
- Deleting a job is a server action: confirm admin on the server, delete the `jobs` row, then remove the methodology object with the service-role client. If file removal fails, log it and do not throw. Do not delete from `storage.objects` in SQL.
- `profiles.email` is a copy of `auth.users.email`, kept in sync by a trigger. Authenticated users can update only `full_name` and `phone`.
- Phase 3 must look users up in `auth.users`, never `profiles.email`. Link an existing user only when `auth.users.email_confirmed_at` is not null.
- Public signup is off. Users are invited. Email confirmation is on.
- Sessions use Supabase auth cookies. Do not use browser local storage.
- `SUPABASE_SERVICE_ROLE_KEY` and `OPENAI_API_KEY` stay in server-only modules. Never prefix them with `NEXT_PUBLIC_`. Do not read or write `.env.local`.

## Phase 1, already on this branch

Done. Not applied to hosted Supabase.

- `supabase/migrations/20261129092717_portal_foundation.sql` — profiles, jobs, job stages, client invites, role lock, RLS, private `methodologies` bucket.
- `lib/supabase/` — browser client, cookie server client, service-role client (`server-only`), session refresh.
- `middleware.ts` refreshes a session only. If the public URL or anon key is missing, it leaves the request alone so the marketing site still renders.
- Setup notes: `app/portal/README.md`. Env names: `.env.example`.

## Phase 2, already on this branch

Done. Not applied to hosted Supabase.

- Marketing chrome lives in `app/(marketing)/`. Root layout keeps font, metadata, `<html>`, and `<body>`. Public URLs are unchanged.
- `/portal/login`, `/portal/auth/callback`, `/portal/privacy`, `/portal`, `/portal/admin`, `/portal/jobs`, `/portal/mfa`.
- `/portal` sends an aal2 admin to `/portal/admin`, an aal1 admin to `/portal/mfa`, and a client to `/portal/jobs`.
- Middleware and `app/portal/admin/layout.tsx` keep clients out of `/portal/admin`.
- Portal layout: white, black, accent `#FF6B35`, Inter, no marketing header or footer.

## Phase 3, already on this branch

Done. Not applied to hosted Supabase.

- Admin creates a job with a server-generated `job_number`. Jobs stay `draft`.
- Admin invites a client with `inviteUserByEmail` (service role, aal2 server check). Existing users are looked up in `auth.users` and linked only when `email_confirmed_at` is set.
- Auth callback links pending invites after `getUser()` confirms the session.

## Phase 4, already on this branch

Done. Not applied to hosted Supabase.

- Admin uploads a methodology PDF from the browser into the private `methodologies` bucket. The app rejects files over 10 MB. The server checks `%PDF` magic bytes, extracts text, and returns a mock stage proposal. No OpenAI calls. DOCX is rejected.
- Invite redirects use `SITE_URL` or `NEXT_PUBLIC_SITE_URL`. They do not use the request Host header.
- Existing users are listed with `auth.admin.listUsers` paging. Lookup errors fail closed.
- Stage editor can add, edit, reorder, and delete. `saveStages` is allowed only while the job is `draft`. Publish is the only draft-to-active path.
- Staff open the file through a short-lived signed URL. Do not show the path in the client UI.

## Phase 5, already on this branch

Done. Not applied to hosted Supabase.

- `/portal/jobs` lists the signed-in client's own `active` and `completed` jobs. Drafts are not shown.
- `/portal/jobs/[id]` shows progress, current stage, timeline, dates, and completed notes. Unknown or not-owned IDs return 404.
- Client queries never select `notes_internal`, `methodology_path`, or `methodology_filename`. No signed URLs for clients.
- Access is `private.owns_job()` plus server-side `client_user_id` and status checks.

## Phase 6, already on this branch

Done. Not applied to hosted Supabase.

- Staff at aal2 update a stage on an `active` job to `pending`, `in_progress`, or `completed`, with a completion date and an optional client-visible note of at most 280 characters. Phone-first. Updates use the user cookie client so RLS applies.
- This action does not create, delete, or reorder stages. It does not change job status to `completed`.
- Clients see the new status, date, and note on `/portal/jobs/[id]`.

## Working rules

- Do not commit, push, or merge unless Shef asks in that chat.
- Do not skip git hooks. Do not force-push.
- Best security practice first. Protect client data.
- Prefer a durable fix over a temporary one.
- If his direction looks wrong, say so. His decision is final.

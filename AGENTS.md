# Agent brief: Shico client portal

Read this before changing the repo. Shef is the decision maker. Do one phase at a time. Do not start the next phase until he asks.

## What this repository is

This git root is the live marketing site for The Shico Group. GitHub: `shef21/shico-group-website`. The public hero is “Build. Optimize. Scale.”, with the logo and a hero video.

Visitors are served from the `main` branch. Portal work is on `portal-phase-1`. Do not merge into `main` until Shef says so.

Agreed merge point: login, the client job view, and the staff job screen all work on this branch, and the Supabase migration has been applied and the Vercel env keys exist. A merge is what can put code on the public site. It does not, by itself, turn the portal on.

The folder on the Desktop named `Shico Group Website Master`, outside this repo, is an older February copy. Do not edit it. Ignore it.

Stay on Next.js 14. Do not upgrade the framework as part of the portal.

## What is being built

A client portal at `/portal` for Shico Distributors CC, trading as Shico Projects and Constructors (Durban: epoxy flooring, roof waterproofing and repairs, and construction tenders).

The public marketing site stays “The Shico Group” (construction, software, consulting, media). Do not rewrite those pages. The portal privacy notice names Shico Distributors CC as the responsible party.

Version 1 only. Do not build photos, WhatsApp, invoices, chat, SMS, or automatic site-progress detection. Do not create sample data.

## Decisions already made

- Saving stages keeps a job `draft`. A separate publish action sets `active`. Clients see only `active` and `completed` jobs.
- Methodology files go straight from the admin browser into the private `methodologies` bucket (PDF or DOCX, 20 MB). Do not post the file through a Next.js route. The server downloads it later and extracts text.
- `jobs.notes_internal` is not granted to `anon` or `authenticated`. Staff read and write it only in a server action that has confirmed `admin`, using the service role.
- A client who can read a job can still see `methodology_path`. Storage policies block the download. Do not show the path or the file in the client UI.
- Do not call OpenAI until Shef has just agreed to a paid test. Until then, parsing returns a labelled sample fixture and must say the stages are not from the uploaded file. Manual stage entry still works. Default model is `gpt-5-mini`, overridable with `OPENAI_MODEL`.
- `private.is_admin()` and `private.owns_job()` read `profiles.role`. Never use `user_metadata` for authorization. Do not add the `private` schema to the Data API schemas in `supabase/config.toml`.
- Sessions use Supabase auth cookies. Do not use browser local storage.
- `SUPABASE_SERVICE_ROLE_KEY` and `OPENAI_API_KEY` stay in server-only modules. Never prefix them with `NEXT_PUBLIC_`. Do not read or write `.env.local`.

## Phase 1, already on this branch

Done. Not applied to hosted Supabase.

- `supabase/migrations/20261129092717_portal_foundation.sql` — profiles, jobs, job stages, client invites, role lock, RLS, private `methodologies` bucket.
- `lib/supabase/` — browser client, cookie server client, service-role client (`server-only`), session refresh.
- `middleware.ts` refreshes a session only. If the public URL or anon key is missing, it leaves the request alone so the marketing site still renders.
- Setup notes: `app/portal/README.md`. Env names: `.env.example`.

There is no login page yet. The public homepage must keep its header, hero video, and footer.

## Do this next, and only this: Phase 2

- Move `Header` and `Footer` out of `app/layout.tsx` into `app/(marketing)/layout.tsx`. Move `app/page.tsx` to `app/(marketing)/page.tsx`. The root layout keeps the font, metadata, `<html>`, and `<body>`. Public URLs stay the same.
- Add `/portal/login`, `/portal/auth/callback`, `/portal/privacy`, and `/portal`.
- `/portal` sends an admin to `/portal/admin` and a client to `/portal/jobs`.
- Middleware and server checks send clients away from `/portal/admin`.
- Portal layout: white, black, accent `#FF6B35`, Inter, no marketing header or footer.
- Privacy page: short POPIA notice. Responsible party is Shico Distributors CC. Data stored is name, email, and job progress (stages, dates, optional notes). Purpose is so the client can track their job. Access is limited to that client and Shico staff. Clients can ask to correct or delete their login.
- Check in a browser: the public homepage still shows the logo, hero video, and footer; login and callback render; a client route toward `/portal/admin` is blocked.

Do not apply the migration. Do not start Phase 3.

## Later phases, do not start yet

3. Admin creates a job with a server-generated `job_number`, invites a client with `inviteUserByEmail`, and links `client_user_id` when they accept. If the email already has a user, link that user.
4. Direct-to-bucket upload, server-side PDF and DOCX text extract, mocked structured parse, stage editor, explicit publish.
5. Client job list and job detail: progress, current stage, timeline, dates, and notes. No internal notes and no methodology file.
6. Staff set a stage to `pending`, `in_progress`, or `completed`, with a completion date and an optional note of at most 280 characters. Usable on a phone.

## Working rules

- Do not commit, push, or merge unless Shef asks in that chat.
- Do not skip git hooks. Do not force-push.
- Best security practice first. Protect client data.
- Prefer a durable fix over a temporary one.
- If his direction looks wrong, say so. His decision is final.

# Shico Ops go-live

Do this **after** the ops PR is merged. Do not run migrations against production from a draft PR.

## 1. Apply migrations in order

On the Supabase project used by this app, apply:

1. `supabase/migrations/20261221120000_ops_phase1.sql`
2. `supabase/migrations/20261221150000_ops_phase2.sql`
3. `supabase/migrations/20261221180000_ops_phase3.sql`

Do not skip or reorder. Phase 2 and 3 depend on Phase 1 helpers (`private.is_ops_staff()`).

## 2. Configure env vars

Copy `.env.example` into the host (Vercel / server). Never prefix secrets with `NEXT_PUBLIC_`.

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only)
- `OPENAI_API_KEY` (server only; optional until transcription / AI quoting is needed)
- `OPS_DEVICE_API_KEY` (server only; min 16 characters; ESP32 header)
- `OPS_COMPANY_ID` (server only; Shico tenant UUID)

## 3. Assign staff `app_metadata`

For each office user, set via the Supabase Admin API / dashboard **app_metadata** (not user_metadata):

- `role`: `staff` or `admin`
- `company_id`: the same UUID as `OPS_COMPANY_ID`

Then sign in at `/ops/login`.

## 4. Verify the handheld contract

With the app running and `OPS_DEVICE_API_KEY` set:

```bash
OPS_BASE_URL=https://your-domain.example OPS_DEVICE_API_KEY='…' node scripts/test-device-upload.mjs
```

The script POSTs a silent WAV to `/api/ops/device/voice-upload` with header `X-Ops-Device-Key` only. A 401 means the key is wrong; 503 means Supabase env is missing.

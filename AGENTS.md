# AeroTrack Pro — Agent Guide

Fleet-tracking SaaS: Next.js 15 (App Router) + React 19 + Supabase + pnpm monorepo.
Always-on security/quality protocol: `.devin/rules/vibecoding-protocol.md`.

## Layout

- `apps/web` — Next.js app (UI + API routes). Pages under `src/app/(app)` (authed portals), `(auth)`, public pages at `src/app` root.
- `apps/ingest` — position ingest service.
- `packages/shared` — domain types (`types.ts`), generated DB types (`types.db.ts`), `fuel-anomaly.ts`. **No mock data lives here anymore.**
- `packages/protocols` — GPS device protocol registry/commands.
- `supabase/migrations` — numbered SQL migrations, applied MANUALLY in the Supabase SQL editor (CLI has no project access).

## Commands

```powershell
pnpm install
pnpm --filter @aerotrack/web exec tsc --noEmit   # typecheck (run before every commit)
pnpm --filter @aerotrack/web exec eslint <files>  # lint changed files
pnpm --filter @aerotrack/web build                # production build
```

## Data architecture (important)

- Tenant isolation via Supabase RLS. `auth_tenant_id()` returns the effective
  tenant (impersonated tenant during admin impersonation, else own tenant).
- `is_super_admin()` is FALSE while impersonating — preserve this.
- Client reads go through `useFleet`, `use-live-data`, `use-platform-data`,
  `useTenantTable` hooks. Writes/mutations SHOULD go through `src/app/api/**`
  with the service-role client (`src/lib/supabase/server.ts`).
- Ingest: `/api/ingest/osmand` (phone/laptop GPS), `/api/telemetry`,
  `/api/webhooks/status` — all gated by `TRACCAR_FORWARD_SECRET` or per-device
  `ingest_token`. Forward secret is REQUIRED in production (fails closed).

## Deploy

- Production: https://www.aerotrack.live — Vercel project `aerotrack-pro-app`
  on team `team_ZaWqrq8FtqnHP1xF1z1LMuMT` (the old `aero-track-pro-web` /
  `prj_JFkorD7nhh7c4rDXs450JbpSDorZ` project 404s — renamed/recreated).
  Repo `Munyah17/AeroTrackPro` (repoId 1291215391).
- Git-triggered deploys are BLOCKED (commit-author permission). Deploy via API:
  `POST /v13/deployments` with `gitSource: {type:"github", repoId:1291215391, ref:"main", sha:<full-sha>}`
  and `target:"production"`, then poll until `readyState=READY`.
- Env vars live in Vercel project settings AND `apps/web/.env.local` locally.
  `apps/web/.env.example` documents all of them.

## Known pending ops

- Migrations must be run manually in Supabase SQL editor; check which are
  applied before assuming a table exists (`device_shares` 0029 and
  `ignition_events`/`platform_settings` 0025/0027 were found MISSING in prod).
- Rotate any secret that was ever committed to git.

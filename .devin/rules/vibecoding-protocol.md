---
description: "Vibecoding production protocol — security, architecture, and quality rules for AeroTrack Pro"
trigger: always_on
---

# Vibecoding Rules — AeroTrack Pro Production Protocol

## 0. Stack adaptation (read first)

These rules were written for a generic frontend→backend architecture. This
project is a **Next.js 15 + Supabase** app with a deliberate hybrid model:

- **Reads** of tenant-scoped data go through the browser Supabase client and
  are authorized by **Row Level Security policies** — this is the intended
  architecture, not a violation. RLS *is* the authorization layer for reads.
- **Writes and privileged operations MUST go through API routes**
  (`src/app/api/**`) using the service-role client, with explicit auth checks.
- Client components must never contain business logic; they may call hooks
  (`src/hooks/**`) that wrap reads, or call API routes for mutations.

When a rule below says "never client→database", apply it as: **never bypass
RLS for tenant data, and never put mutations/business logic in client
components**. New sensitive write paths should be API routes, not direct
client `.insert/.update/.delete`.

## 1. Strict architecture

- NEVER write business logic in Client Components.
- NEVER use client-side SDK methods for mutations in new code — use API
  Routes / Server Actions. (Existing RLS-guarded reads are acceptable.)
- Service-role key usage is confined to `src/lib/supabase/server.ts` and API
  routes. It must NEVER reach the client bundle.

## 2. Database security

- RLS enabled on ALL tables. Policies are the authorization layer for
  tenant-scoped reads — keep them tight and tenant-scoped.
- `is_super_admin()` cross-tenant policies exist for Master Portal surfaces;
  they are suspended during impersonation by design — preserve that.
- Extract user identity server-side from the auth token (`auth.uid()` /
  `auth_tenant_id()`), never from request body fields.
- Missing/invalid token → 401/403 immediately. Return only data the caller
  may see (least privilege).
- Postgres functions: `REVOKE EXECUTE ... FROM public, anon`; grant only what
  is needed.

## 3. Application security

- NO PUBLIC STORAGE BUCKETS. Rename uploads to `crypto.randomUUID()`; use
  signed URLs for retrieval.
- Payments/webhooks: NEVER trust `req.body` — verify provider signatures;
  failure → 400.
- Validate EVERY API input with Zod; failure → 400 before any DB work.
- Rate-limit mutation endpoints (see existing IP-throttle pattern in
  `/api/pwa/event`, `/api/ops-event`).
- NEVER hardcode secrets — `process.env.*` only. `NEXT_PUBLIC_*` vars are
  public by design; never put secrets in them.
- Keep `apps/web/.env.example` in sync when adding env vars.

## 4. Error handling & logging

- NEVER return raw error messages/stack traces to clients in production —
  generic message out, details logged server-side only.
- Wrap API routes in try/catch.
- Logs: IDs and status only — strip PII (email, phone, IP, names).

## 5. Change management

- Before ANY change, analyze downstream effects: data relationships, auth
  flows, authorization, permissions, cross-feature interactions.
- Verify with the user before structural changes, large refactors, or
  security-sensitive modifications.
- Prefer CLI (git, Supabase, Vercel API) over manual steps.
- DESTRUCTIVE OPERATIONS: never run scripts that delete databases, drop
  production tables, or reset data with active users. No exceptions.

## 6. Testing & quality — Definition of Done

- A feature is NOT done until it works, the happy path is verified, and no
  existing checks break.
- Bug fixes MUST include a reproduction step.
- Payment/Auth/Data-deletion changes verified with extreme caution.
- Before EVERY commit: `tsc --noEmit` and `eslint` must pass. Treat type
  errors as runtime errors. Verify the production build compiles.

## 7. Pre-code checklist

- [ ] Architecture: does this bypass RLS or put mutations in a client component?
- [ ] Auth/Authz: are auth checks present? Least privilege respected?
- [ ] Data protection: input validated (Zod)? Output encoded? Injection-safe?
- [ ] Config: any hardcoded credentials or secrets?
- [ ] Resilience: error handling and timeouts present?

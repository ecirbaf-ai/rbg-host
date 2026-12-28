# Project memory

## Product intent & audience

- RBG Rewards Platform: mobile-first loyalty/rewards web app for Rebero Business Group (Rwanda).
- Core features: server-confirmed spin wheel with transparent predetermined benefits, points engine, gift inventory & claims, verified MTN MoMo purchases, marketplace, referrals, support tickets, notifications, admin dashboard with analytics, multi-business partner management.
- New Year 2027 campaign experience: countdown, greeting card generator with WhatsApp sharing.
- Stack: Vite + React + TypeScript, Tailwind, lucide-react icons, `@/` alias for `src/` (global conventions in `.bolt/prompt`).
- Backend: Supabase (Postgres, Auth, Edge Functions); must degrade gracefully when not configured.
- Deployment target: Netlify (frontend) + Supabase (backend); `netlify.toml`, `.env.example`, README with setup docs in place.

## Brand personality & voice

- RBG branding on setup/fallback screens; loyalty/gamified, celebratory tone for campaign features.

## Visual design & UX direction

- Mobile-first, polished, production-quality, non-cookie-cutter (per `.bolt/prompt` global instructions).
- Missing-config state renders a branded "database connection not configured yet" setup screen instead of crashing.
- Low-bandwidth optimizations expected: compressed/lazy-loaded images, pagination, loading indicators, retry options, offline-capable PWA shell where appropriate.
- Never show false success states; pending/failed server operations must be visibly distinct (e.g., unverified payments, failed emails).

## Decisions, constraints & rationale

- Supabase client gated: setup screen when env vars absent; auth provider only mounts when client exists.
- Critical fix applied: security helper functions were over-locked ("permission denied" for public reads); now executable by public role.
- Admin authorization via trusted DB trigger; users cannot self-assign admin. Designated SUPER_ADMIN email auto-grants role on verified registration (email stored in DB logic, no credentials in code).
- Password reset flow added via Supabase email auth; sessions persist via auth provider.
- Spin wheel: server-confirmed benefits, idempotency, interrupted-connection recovery, spin history.
- MTN MoMo: payment records/status structure ready but explicitly pending official merchant credentials — no fabricated success or points from unverified transactions.
- Email provider pending configuration; documented in `.env.example`.
- Removed unused `PublicRoutes` block; fixed type/import issues; typecheck and production build pass.
- Architecture rules: frontend never final authority for payments, balances, gift stock, or eligibility; server-side validation, RLS, RBAC, audit logs, rate limiting, webhook signature validation, idempotency keys expected.
- DB work: inspect existing schema first; no duplicate tables; reversible/documented migrations; never delete existing user data.
- Financial accounting: cash revenue kept separate from loyalty points; unredeemed points are not cash revenue.

## Open questions & assumptions

- MTN MoMo merchant credentials and email provider account still required to activate those integrations.
- Full schema across listed tables (partners, referrals, support tickets, notifications, etc.) assumed partially deployed; verify coverage before new migrations.
- Referral abuse prevention, notification preferences, and support ticket flows specified but implementation status not yet confirmed in code.
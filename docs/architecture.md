# Hi-B Architecture and Maintenance Rules

## Application boundaries

Hi-B keeps customer and administrator entry points separate while sharing only stable domain rules and infrastructure.

| Area | Responsibility |
| --- | --- |
| `app/` | Next.js route composition, server pages, route handlers and server actions |
| `app/account/`, `components/account/` | Customer account experience |
| `app/admin/`, `components/admin/`, `app/api/admin/` | Administrator experience and privileged HTTP endpoints |
| `components/` | Reusable presentation primitives; do not put authorization here |
| `contexts/`, `hooks/` | Client-side state and UI orchestration only |
| `lib/validations/` | Shared input schemas and parsing |
| `lib/helpers/` | Pure transformations and formatting; avoid database writes here |
| `lib/supabase/` | Supabase client construction, session validation and trusted profile lookups |
| `supabase/migrations/` | Ordered, immutable production database changes |

## User and admin separation

- Customer pages and actions use the authenticated server client and always scope reads/writes to the authenticated user.
- Admin pages and API routes remain under the admin route/component namespaces.
- Every privileged API operation must call the shared admin-session guard and enforce authorization again through database RLS/policies.
- Do not expose admin write operations through public product endpoints. Public catalog routes are read-only.
- Never authorize from `user_metadata`; it is user-editable. Use the canonical `public.users.role` profile through a server-side lookup.
- Keep customer-specific UI and admin-specific UI in their existing feature directories even when they share a domain service.

## Sharing rules

Share domain rules, not route controllers:
- Product validation, slug normalization, pricing rules and inventory invariants belong in shared validation/domain modules.
- Customer and admin pages can use the same product types, formatters and pure domain functions.
- Customer and admin route handlers remain separate because they have different authorization, data exposure and write permissions.
- Reuse the authenticated Supabase client for user-owned work. Use the service-role client only for operations that genuinely require it, only from server-only modules, and only after explicit authorization.
- Consolidate duplicate implementations only after confirming there are no callers. Dead providers and legacy endpoints should not be kept as a second source of truth.

## SOLID / OOP guidelines

Apply SOLID pragmatically:
- **Single Responsibility:** pages compose UI; hooks orchestrate client interaction; actions/route handlers coordinate use cases; domain helpers enforce business rules.
- **Open/Closed:** add new policies through small strategies or schema extensions instead of copying existing handlers.
- **Liskov Substitution:** shared contracts must preserve the same validation and result semantics in customer and admin adapters.
- **Interface Segregation:** expose focused read/write interfaces instead of a large generic repository with every operation.
- **Dependency Inversion:** domain/use-case code should depend on typed repository contracts where it benefits testing; Supabase is an infrastructure adapter.
- Use classes only when object identity, lifecycle, state or injected behavior is useful. Pure functions and typed interfaces are preferable for stateless transformations; adding classes purely to satisfy an OOP label increases complexity.

## Performance and UX guardrails

- Paginate catalog and administration lists as data grows; do not make client-side tables fetch unlimited rows.
- Select only required columns. Avoid `select("*")` on public endpoints.
- Use realtime only for screens that require live updates and always filter private streams by owner.
- Prefer lazy client initialization in hooks and remove global providers that duplicate active server-action/realtime flows.
- Product actions must remain visible and keyboard reachable on touch devices.
- Respect `prefers-reduced-motion`; do not make animation a prerequisite for accessing controls.
- Use optimized responsive images and constrain remote image hosts to verified providers.

## Validation required before merge

Run on the same branch head:
```powershell
npm test
npm run lint
npx tsc --noEmit
npm run build
git diff --check
```

Also verify customer/admin journeys at mobile (360–390 px), tablet (768 px) and desktop (1280 px+), with reduced motion enabled and disabled. These visual and network checks must be performed in a real browser; static checks do not replace them.

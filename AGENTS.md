# Architecture rules
- Gmail stock views share one React Query cache and pure date/filter helpers so mutations refresh all user counts and alerts consistently.
- Gmail replacement uses an atomic, admin-checked database function so failure cannot detach the existing Gmail or allow double assignment.
- Admin screens share AdminNavigation; user view/filter state is URL-based to preserve navigation after refresh while financial screens retain their existing routes.
- Store authoritative admin roles in protected public.user_roles and use the is_admin RPC for UI and function authorization; profile flags are legacy compatibility only, preventing self-service privilege escalation.
- Limit direct client reads of global_settings to explicitly public keys; read shared private values through authenticated edge functions using server-held credentials so required flows remain available without table-wide exposure.
- Centralize subscription entitlement and scheduled-reset authorization in shared edge-function helpers so privileged access checks stay consistent and testable.
- Keep marketplace routes separate from the existing Admin and Finance screens; authorize Super Admin actions with `is_admin`, row policies, and server-validated order functions so commerce features cannot broaden existing access.
- Save product records and variants through the admin-checked transactional function so published listings are never partially visible.
- Keep the customer storefront's cart and theme providers shared at the app root so the homepage, marketplace, and shared navigation stay consistent without changing Admin or Finance behavior.
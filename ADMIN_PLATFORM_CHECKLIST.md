# Advanced Admin Platform checklist

## Final local acceptance — 2026-12-20

- [x] Isolated local E2E database target verified as `vybern_test`; existing migrations were current. No development or production database was used.
- [~] Desktop acceptance: Header, authentication, catalogue, wishlist, bag, DE navigation and FA RTL checks passed in the focused desktop suite. The new authenticated checkout/mock-payment/payment-result test reached the cart mutation, then its final browser run was blocked by the same host Playwright idle-worker condition before completion.
- [x] Customer-facing cart copy no longer presents the authenticated shopping bag as preview/demo inventory. Guest checkout remains sign-in-gated.
- [x] SEO baseline: locale metadata and `hreflang` alternates are present on locale and collections routes. Interactive controls exercised in the acceptance path retain accessible names and keyboard-backed native controls.
- [~] Mobile Chrome acceptance is blocked on this host: the Playwright worker remains idle after local servers become ready and produces no test result. It was stopped after the configured run; timeouts were not increased or retried.
- [~] Production SEO still needs an operator-supplied canonical public origin before `robots.txt`/`sitemap.xml` can be safely generated; none is configured in the repository.

- [x] Secure product detail, duplication and safe deletion APIs
- [x] Product archive/publish lifecycle and audit logging
- [x] Product listing/editor actions wired to the new lifecycle APIs
- [x] Safe variant removal archives history-bearing variants
- [x] Product media-reference removal client workflow
- [x] Authoritative product and variant promotional pricing
- [~] Authenticated browser workflow is verified for Collections on the desktop project; the mobile project is blocked before test execution by Chrome launch timeout in this host
- [x] Media, variant and inventory management UI
- [x] Dashboard analytics visualisations and date-range API
- [~] Orders, customers, categories, collections, payments and shipping modules
- [~] Dedicated orders and fulfilment UI now uses secure search and state transitions; next: customer profiles and inventory workspace
- [~] Dedicated customer profiles and inventory movement workspace implemented; next: category and payment management
- [~] Categories and payment monitoring have dedicated secure interfaces; next: collections and shipping configuration
- [~] Persisted shipping-rate management with safe deactivation implemented; collections need their own data model and lifecycle APIs
- [x] Collections: authenticated desktop workflow verifies multilingual content and SEO editing, uploaded cover images, product assignment/reordering, publication/storefront visibility and archival removal; migration applied to the development database without reset
- [x] Storefront CMS: published, locale-specific content now drives Boutique, Eyewear Care, trust indicators, newsletter, Our Story, footer, social/contact details, FAQ/legal pages and page-level SEO through the shared server resolver
- [x] Authenticated CMS browser lifecycle: draft, publish and visibility behaviour verified against the dedicated E2E database; production build passes
- [x] Final active SUPER_ADMIN safety: role/status transitions are serialised with a transaction-scoped advisory lock; isolated concurrency regression coverage passes
- [x] Marketing and newsletter: consent-backed persistent subscriptions, duplicate handling, secure token-based unsubscribe API, subscriber filtering/CSV export, multilingual campaign drafts and schedules, recorded-event analytics, RBAC/CSRF/rate limits/audit logging; delivery/open/click require an external email provider and are explicitly not simulated
- [x] Store settings: secure persisted configuration workspace wired to the existing settings API
- [x] Staff and permissions: dedicated management workspace exposes role permissions and uses the existing role/status transition service, session revocation and final-super-admin invariant
- [x] Audit logs and system health: searchable server-side audit filters plus secret-safe database, Redis, media configuration and background-job diagnostics
- [~] Reviews: persisted verified-purchase submission, moderation, storefront and admin workflows are implemented; integration/browser execution remains pending local PostgreSQL/Redis availability.
- [~] Customer Support: persisted ticket/conversation workflow, customer history and replies, order association, secure staff assignment/status/priority controls, internal notes, search/filter/pagination APIs, RBAC/CSRF/rate limits/audit logs and EN/FA/DE customer/admin workspaces are implemented; migration and runtime verification remain pending local PostgreSQL/Redis availability.
- [x] Dedicated Reports workspace: secured, date-filtered operational aggregations, deterministic top-product/category rankings, responsive EN/FA/DE charts and CSV exports for orders, payments, inventory, customers, support, reviews and newsletter subscriptions.

## Stabilisation verification — 2026-12-05

- [x] Docker PostgreSQL and Redis containers verified healthy; development database preserved. Pending migrations were applied with `prisma migrate deploy` only: Customer Support on `vybern`; Product Reviews and Customer Support on isolated `vybern_test`.
- [x] Test-database safety guard verified in source and exercised by the full backend suite: `TEST_DATABASE_URL` must target exactly `vybern_test`, then the connected database is checked before fixtures run.
- [x] Backend: lint, typecheck, production build and full test suite pass (26 files, 101 tests).
- [x] Frontend: lint (0 errors; 21 existing warnings), typecheck, production build and unit suite pass (7 files, 26 tests).
- [~] Desktop Playwright: collection, promotions and review workflows were verified after isolated identities were added. A full rerun still hit retained Redis OTP-IP throttling from earlier runs; the E2E server configuration now uses isolated identities, a 30-second compliant cooldown and a test-only IP ceiling of 100. Re-run desktop and mobile suites from a clean OTP rate-limit window before release.
- [~] No claim of production readiness: the complete desktop/mobile browser matrices remain to be rerun; external email delivery/open/click analytics still require an email provider and are intentionally not simulated.

## Final regression follow-up — 2026-12-05

- [x] Frontend warning review: reduced the reported set from 21 to 6 without lint suppression. Fixed stale React effect dependencies in customer support, customer, order, review and storefront-review workspaces; removed unused imports/bindings; and migrated account avatars and dashboard product thumbnails to `next/image`. The 6 remaining warnings are dynamic product/CMS collection preview images and need a deliberately configured image-loader/remote-pattern policy before conversion; they remain visible rather than being suppressed.
- [x] Frontend: lint completed with 6 warnings and 0 errors; typecheck, unit suite (7 files, 26 tests) and production build pass.
- [x] Backend: lint, typecheck and production build pass.
- [~] Backend full suite: 28 tests passed; database-backed suites could not initialise because the configured `vybern_test` PostgreSQL credentials for user `vybern` are rejected. The resulting run reports 18 failed files, 8 passed files, 5 failed tests and 68 skipped tests; the failures are all the same `PrismaClientInitializationError`, with subsequent teardown noise.
- [~] Authenticated desktop Playwright: starts only until global setup runs, then stops at `prisma migrate deploy` for the same rejected `vybern_test` credentials. The test harness continues to use isolated administrator identities, a maximum of two OTP requests, the returned bounded `Retry-After` delay (at most 30 seconds), and E2E-only development OTP configuration. Production rejects `SMS_PROVIDER=development`.
- [~] Mobile Playwright and required authenticated browser screenshots (dashboard/management pages, light/dark and RTL/LTR) remain blocked by the unavailable isolated database. They were not fabricated or substituted with unauthenticated screenshots.

## Database recovery and browser follow-up — 2026-12-05

- [x] PostgreSQL authentication diagnosed without exposing credentials: the Compose password, running PostgreSQL role, `vybern_test` ownership, named persistent volume and `127.0.0.1:5433` mapping are healthy. `TEST_DATABASE_URL` and `E2E_DATABASE_URL` had stale password segments while `DATABASE_URL` matched the container. A process-local guarded URL derived from the working connection and targeting exactly `vybern_test` restored access; no database, volume, Redis data or development credential was changed.
- [x] Safety guard, migration status and backend verification: the guarded URL was checked to target only `vybern_test`; 24 migrations are current; backend suite passes (26 files, 101 tests).
- [x] Frontend unit verification: 7 files, 26 tests pass.
- [~] Desktop Playwright recovery: after Docker Desktop was restarted, its existing PostgreSQL and Redis containers were found stopped (`Exited (255)`) and were started in place without recreation. PostgreSQL health and Redis `PING` then passed. The authenticated run passed 4 workflows (reviews, marketing, promotions and collections) before exposing a real Region Preference dialog race in the test helper. The helper now waits up to 3 seconds for the dialog before dismissal; complete desktop/mobile reruns remain required.
- [~] CMS accessibility regression: the authenticated CMS workflow then reached the editor but could not find locale-specific accessible form labels such as `en heading`. This is an actionable editor accessibility/test failure, not an assertion to weaken. Screenshot capture, visual inspection and the mobile matrix remain pending its correction and full reruns.
- [~] CMS follow-up: translation fields are semantically grouped by their locale fieldset and the browser workflow now queries that accessible group plus its visible labels. The next run reached the API submission and received HTTP 500 from `POST /admin/cms` rather than the expected 201. This is a genuine server-side CMS creation regression; full browser matrices and screenshots remain pending investigation and correction.
- [x] CMS creation root cause: the actual browser payload reused the unique `boutique` section key after an earlier workflow had persisted it in the isolated E2E database. Prisma raised `P2002`, which the route exposed as HTTP 500. The route now preserves the unique constraint and maps that exact conflict to HTTP 409 `CMS_SECTION_KEY_EXISTS`; backend lint and typecheck pass. The E2E lifecycle still needs deterministic isolated CMS fixture cleanup or a unique storefront-compatible fixture before it can validly expect a new 201 response.
- [x] CMS E2E fixture isolation: `boutique` is a reserved storefront key, so guarded global setup deletes only that key after verifying the connection is exactly `vybern_test`. The authenticated CMS lifecycle passed twice consecutively against the same persistent test database without a reset; the second run also tolerated the compliant OTP cooldown.

## Complete browser matrix verification — 2026-12-05

- [x] Guarded test configuration: both `TEST_DATABASE_URL` and `E2E_DATABASE_URL` were verified to target exactly `vybern_test`; the existing global setup reapplied migrations and retained deterministic, scoped fixture cleanup without a database reset or Redis flush.
- [x] Desktop Playwright matrix: 9 passed, 0 failed, 0 skipped.
- [x] Mobile Playwright matrix: 9 passed, 0 failed, 0 skipped. The initial parallel mobile launch encountered host Chrome-launch contention before five tests executed; the complete matrix was rerun serially with unchanged assertions and timeouts.
- [x] Regression coverage confirmed in both matrices: CMS lifecycle runs against the duplicate-key-safe reserved fixture; product creation verifies variant/image/publication flow with missing-media recovery; and authenticated storefront coverage retains CSRF logout and OTP-rate-limit-safe helpers. Product creation retries retain the existing draft, variant and completed image state rather than duplicating them after a partial failure.

## Admin platform visual refinement — 2026-12-05

- [x] Shared Admin Shell: responsive collapsible navigation, active route states, contextual breadcrumbs, persistent Back to Store access and compact mobile navigation were implemented with existing tokens and authentication controls.
- [x] Shared workspace system: dashboard cards/charts, report distributions, filters, tables, forms, alerts, empty states and image workflows now share a compact charcoal/ivory/gold visual language with keyboard-visible focus treatment and RTL-safe logical layout.
- [x] Verification: frontend lint (0 errors; 7 pre-existing image advisories), typecheck, unit suite (7 files, 26 tests) and production build pass. Full guarded Playwright matrices were run serially after the refinement: desktop 9 passed / 0 failed / 0 skipped; mobile 9 passed / 0 failed / 0 skipped.
- [~] Manual browser screenshot capture: the local browser connector timed out before it could open the authenticated preview tab; no mock or fabricated screenshots were created.

## Final release validation — 2026-12-05

- [x] Backend: lint and typecheck passed; full Vitest suite passed (26 files, 101 tests); production TypeScript build passed against the guarded `vybern_test` configuration.
- [x] Frontend: lint passed with 0 errors and 7 existing image advisories; typecheck passed; full unit suite passed (7 files, 26 tests); production build passed.
- [x] Serial browser matrices: desktop 9 passed / 0 failed / 0 skipped; mobile 9 passed / 0 failed / 0 skipped. Both runs verified the isolated E2E target before startup.
- [~] Authenticated Admin screenshots: no screenshot files were produced in this validation run. The Playwright matrices ran successfully, but a dedicated authenticated screenshot harness remains required; no mock screenshots were substituted.

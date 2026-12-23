# VYBERN EYEWEAR

VYBERN EYEWEAR is an in-progress premium multilingual eyewear commerce platform. It combines a Fastify commerce API with a Next.js storefront for English, Persian, and German audiences. It includes an experimental browser-based virtual try-on proof of concept; it is not ready for production fitting decisions.

The project is under active development and is not production-ready. The validated local test environment is not a production deployment or a substitute for operational review.

## Technology

### Backend

- Node.js 22+
- TypeScript
- Fastify 5
- Prisma 6
- PostgreSQL
- Redis
- Zod validation

### Frontend

- Next.js 16 App Router
- React 19
- TypeScript (strict mode)
- Tailwind CSS 4
- next-intl
- GSAP, Three.js and MediaPipe Tasks Vision
- Local Doran and Vazirmatn typography assets

## Repository structure

```text
BackEnd/   Fastify API, Prisma schema/migrations, tests and local Docker services
FrontEnd/  Next.js storefront, design tokens, i18n and UI components
docs/      Deployment, architecture and acceptance documentation
```

Archived local research and visual references live outside this repository at `../Vybern-Archive/`. They are not needed to install, build or deploy the application.

## Current implementation status

### Commerce and administration platform

- Fastify REST API foundation with health and readiness endpoints.
- Multilingual public catalogue endpoints for products and categories.
- Cookie-based OTP session authentication with CSRF protection for state-changing requests.
- Cart, order, payment, shipping, discount, customer-address, media, settings and administration API modules.
- A permission-protected administration platform for products, variants, inventory, categories, collections, promotions, orders, customers, payments, shipping, staff, reviews, support, reports, audit data, settings, CMS and marketing/newsletter operations.
- Multilingual storefront CMS sections, collection management, review moderation and customer-support workflows.
- Dashboard and reporting endpoints backed by persisted data, with range-aware operational metrics and CSV exports that neutralise spreadsheet formula values.
- Prisma migrations, PostgreSQL/Redis local development configuration and OpenAPI documentation.
- Next.js App Router storefront with locale routes for English (`en`), Persian (`fa`, RTL) and German (`de`).
- Homepage, catalogue, product, account, search, services, boutique, care, collection and story routes.
- Real guest and authenticated cart integration using authoritative server-side variant prices and stock checks.
- Atomic, idempotent guest-cart reconciliation after OTP authentication; a stable guest-cart ID prevents duplicated quantities on retries and local data clears only after confirmed reconciliation.
- Guest wishlist persistence plus authenticated wishlist persistence, synchronised across the Header, catalogue and product-detail views.
- Responsive, locale-aware Header navigation with persistent language, region and theme preferences, accessible search/dialog focus handling, account controls and RTL support.
- A Fastify API with OTP sessions, CSRF protection, catalogue, cart, order, payment, shipping, discount, address, media, settings and administration modules.
- Prisma migrations and local PostgreSQL/Redis development configuration.
- Unit and integration test suites, strict TypeScript, ESLint and production build scripts.

### Production limitations and experimental functionality

- The virtual try-on route uses camera access, MediaPipe face landmarks and Three.js frame assets. Its product assets and fit calibration are experimental and must not be presented as optical advice or a production fitting guarantee.
- Payments use the configured mock provider in local and E2E environments. A production payment provider, credentials, webhook verification and operational reconciliation are still required.
- Newsletter subscriptions and campaigns are persisted, but delivery, open and click processing require a configured external email provider; they are intentionally not simulated as production delivery.
- Fulfilment operations and deployment runbooks still require an operator-owned production process.

### Validation status

The guarded `vybern_test` workflow has passed 27 backend test files / 105 tests, frontend unit tests, typechecks, linting and production builds. The additive `CartMerge` and `WishlistItem` migrations were applied and verified against `vybern_test` before the local development database.

Focused serial desktop Playwright workflows passed OTP persistence/logout and Header visual interactions, with genuine light/dark, RTL, cart, search, wishlist and account-menu captures. The complete desktop regression matrix remains incomplete. Mobile browser validation is blocked in this environment by a reproducible Google Chrome launch timeout: the Playwright worker and Chrome process remain idle after launch. This is not a claim of complete browser validation, visual sign-off, security certification or production readiness.

### Homepage checkpoint

- Featured Products and Accessories read the real published catalogue. Product actions use real variant IDs, and displayed prices use each variant's authoritative currency.
- The public CMS response now carries a minimal rendering state per requested section: `UNCONFIGURED`, `PUBLISHED`, `HIDDEN`, `DRAFT`, or `ARCHIVED`. Only published and visible content is returned; hidden, draft and archived content is never exposed.
- `UNCONFIGURED` preserves approved built-in storefront content. `HIDDEN`, `DRAFT` and `ARCHIVED` suppress the supported Homepage section, preventing a hard-coded fallback from restoring intentionally unavailable content. CMS-driven Hero, service cards and promotional sections use this contract.
- The Hero refreshes its GSAP lifecycle when its CMS content changes. Services, Featured Products, Accessories and the Virtual Try-On promotion honour section visibility.
- Newsletter submission checks marketing consent, reports successful and duplicate subscriptions, and disables repeat submissions after completion. Footer payment/social previews are not shown unless official configuration is present. Boutique and eyewear-care card overlays are positioned correctly in RTL.

Homepage validation currently includes frontend typecheck, lint, 27 unit tests and a production build; backend typecheck, lint, 105 tests and a production build; plus localhost browser verification without CMS CORS failures. This is deliberately not a production-readiness claim.

Remaining Homepage limitations:

- CMS has one mutable publication state and does not support independent published and draft revisions.
- Full CMS mutation lifecycle browser coverage is incomplete.
- Full-page screenshots across all themes and representative viewport widths are incomplete.
- The complete cookie-consent lifecycle and remaining Homepage visual acceptance have not been independently confirmed end-to-end.
- The existing mobile Playwright Chrome launch limitation remains unresolved.

## Backend API

The API is served under `/api/v1`. Confirmed public endpoints include:

- `GET /health`
- `GET /ready`
- `GET /products`
- `GET /products/:slug`
- `GET /categories`
- `POST /service-requests/eye-exam`
- `POST /service-requests/lens-upgrade`

Authentication uses OTP verification. A successful verification sets an opaque HttpOnly session cookie and provides a CSRF token. Authenticated mutations, including cart, order, payment, address and administration actions, require the session cookie and `x-csrf-token` header. Order creation also requires an `Idempotency-Key` header.

Cart endpoints include authenticated reads and mutations plus `POST /cart/merge`. The merge accepts only variant IDs and quantities, validates availability and current pricing in the API, reconciles within a serializable transaction and records the user/guest-cart pair so a completed request can be retried safely. Wishlist endpoints are authenticated at `GET /wishlist` and `PUT`/`DELETE /wishlist/items/:productId`; all writes require CSRF validation and enforce per-customer ownership.

OTP requests require an E.164 number (for example, an Iranian number beginning `+98`). The service applies a per-number resend cooldown and per-number/per-IP request windows. The storefront honours the server's `Retry-After` response and shows a countdown; wait for it to complete rather than repeatedly submitting the form.

Service requests are public contact requests, not confirmed appointments or orders. They require an `Idempotency-Key` header, are rate-limited, and are persisted with a `PENDING` status for staff review. After pulling the service-request feature, apply its additive Prisma migration with `npm run prisma:deploy`; never use `prisma migrate reset` for this workflow.

Customer account endpoints include `GET/PATCH /account/profile`, `GET/POST/PATCH/DELETE /account/addresses`, `GET /orders`, `GET /orders/:orderId`, `GET /account/payments`, and `POST/GET/DELETE /account/avatar`. Avatar writes require CSRF protection; the avatar content endpoint only serves the authenticated owner.

Administrator endpoints are protected by the existing role guard, including `/admin/me`, `/admin/dashboard`, order/customer/payment monitoring, inventory, catalog and store-settings operations. Use `npm run admin:provision` only through a trusted local operator workflow after the account has completed OTP authentication.

Run the backend locally to access Swagger UI at `http://localhost:3001/docs` for the complete, generated contract.

## Local development

### Prerequisites

- Node.js 22 or newer
- npm
- Docker Desktop for PostgreSQL and Redis

### Backend

```bash
cd BackEnd
cp .env.example .env
# Replace every uppercase placeholder in .env with local values. Generate
# AUTH_SECRET with: openssl rand -hex 32
# Keep POSTGRES_USER, POSTGRES_PASSWORD and POSTGRES_DB aligned with DATABASE_URL.
docker compose up -d
npm install
npm run prisma:generate
npm run prisma:deploy
npm run prisma:seed
npm run dev
```

`MEDIA_STORAGE_PATH` controls local avatar and product-media storage, and `MEDIA_MAX_FILE_SIZE_BYTES` limits uploads. The storage directory is runtime data and must remain outside version control. For production, use durable shared/object storage behind the same storage interface: local filesystem storage is suitable only for a single persistent instance, not serverless or multi-instance deployments.

Apply checked-in migrations without resetting data:

```bash
npm run prisma:deploy
```

The backend runs at `http://localhost:3001`. PostgreSQL is exposed locally on port `5433`; Redis is exposed on `6379` by the supplied Compose configuration.

Useful backend checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

### Frontend

```bash
cd FrontEnd
npm install
npm run dev
```

The frontend runs at `http://localhost:3000`. Locale routes are available at:

- `http://localhost:3000/en`
- `http://localhost:3000/fa`
- `http://localhost:3000/de`

Useful frontend checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

### End-to-end tests

Playwright runs the storefront on port `3100` and a dedicated development API on
port `3101`. It never uses the normal development database: set
`E2E_DATABASE_URL` to the disposable `vybern_test` PostgreSQL database before
running it. The global setup applies checked-in migrations and seeds the two
development OTP accounts used by the browser tests.

```bash
cd FrontEnd
E2E_DATABASE_URL='postgresql://<user>:<password>@127.0.0.1:5433/vybern_test?schema=public' npm run test:e2e
```

The E2E runner requires a locally installed Google Chrome and validates both
desktop and iPhone-sized projects. Do not point `E2E_DATABASE_URL` at a shared,
development or production database. Playwright reports, traces, screenshots and
temporary media are deliberately ignored by Git.

For the current Header/cart/wishlist checkpoint, do not interpret the normal desktop or mobile matrix commands as completed validation: use the focused serial desktop workflow records and retain local visual captures outside Git.

For deterministic release verification, run the projects serially after setting the guarded test URL:

```bash
npx playwright test --project=desktop --workers=1
npx playwright test --project=mobile --workers=1
```

`npm run build` uses the supported Webpack compiler for Next.js production builds. Start the resulting production server with:

```bash
npm run start
```

The experimental VTO asset checks can be run with `npm run validate:vto-assets`. The generation commands in `FrontEnd/package.json` are development tooling; do not run them unless deliberately regenerating the corresponding checked-in assets.

## Internationalisation

The storefront uses `next-intl` with English, Persian and German locale routes. Persian renders with RTL document direction; English and German use LTR. User-facing strings in the implemented frontend are stored in locale message files.

## Development roadmap

1. Frontend foundation — completed
2. Header and Announcement Bar — implemented; visual refinement can continue alongside later work
3. Cinematic Hero and ScrollExperience
4. Product catalogue and product details
5. Authentication integration
6. Shopping cart integration
7. Checkout and order flow
8. Real-time Virtual Try-On
9. Optimisation and deployment

Backend capabilities should be integrated only when the corresponding frontend phase is approved. A backend endpoint existing in this repository does not mean its customer-facing experience is complete.

## Security and repository hygiene

Do not commit `.env` files, credentials, generated build output or dependency directories. Keep only `.env.example` files under version control. Production secrets must be supplied by the deployment platform.

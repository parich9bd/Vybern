# Production deployment

VYBERN requires an HTTPS frontend origin, a separately deployed Fastify API, managed PostgreSQL and managed Redis. The checked-in Docker Compose file is for local development only; it must not be used as the production database or cache deployment.

## Required configuration

Provide these through the deployment platform's secret store, never through Git or a client-side environment variable:

```dotenv
NODE_ENV=production
DATABASE_URL=postgresql://…                 # managed PostgreSQL, TLS enabled
REDIS_URL=rediss://…                         # managed Redis, TLS enabled where offered
CORS_ORIGIN=https://shop.example.com         # one exact public frontend origin
AUTH_SECRET=<unique 32+ byte random secret>
AUTH_COOKIE_NAME=vybern_session
AUTH_COOKIE_SECURE=true
AUTH_COOKIE_SAME_SITE=lax
SMS_PROVIDER=kavenegar
KAVENEGAR_API_KEY=<Kavenegar API key>
KAVENEGAR_OTP_TEMPLATE=vybern-otp
PAYMENT_PROVIDER=zarinpal
ZARINPAL_MERCHANT_ID=<Zarinpal merchant UUID>
ZARINPAL_CALLBACK_URL=https://api.example.com/api/v1/payments/zarinpal/callback
MEDIA_STORAGE_PATH=/var/lib/vybern/media
```

`NEXT_PUBLIC_API_URL` is public frontend configuration and must be the HTTPS API origin plus `/api/v1`. `NEXT_PUBLIC_AUTH_CSRF_COOKIE_NAME` must remain `${AUTH_COOKIE_NAME}_csrf`.

The Zarinpal callback URL is an API URL, not a frontend route. The API verifies the authority and immutable stored IRR amount server-to-server before marking an order paid. Keep the merchant ID and all database, Redis and session secrets in the secret store. Rotate `AUTH_SECRET` only with a deliberate session-invalidating maintenance plan.

Kavenegar uses its approved Lookup template API with the generated OTP as its sole `token`; do not use the generic SMS endpoint for login codes. The `vybern-otp` template needs one token placeholder and must be approved before release.

## Release procedure

1. Build backend and frontend artefacts from the reviewed revision; inject production configuration only at runtime.
2. Verify PostgreSQL backups/PITR are enabled and perform a restore test into an isolated database before the first release.
3. Run `npm run prisma:deploy` once, with `DATABASE_URL` set to the production database. Do not run `prisma migrate dev` or `prisma migrate reset`.
4. Deploy the API, then require `GET /api/v1/ready` to return 200 before routing traffic. It verifies PostgreSQL and Redis.
5. Deploy the frontend behind HTTPS. Configure the reverse proxy/load balancer to preserve HTTPS and forward the API callback path unchanged.
6. Configure Zarinpal with the exact callback URL and complete one low-value live acceptance payment. Confirm a duplicate callback does not change order or stock a second time.
7. Monitor API 5xx responses, payment failures, pending-payment expiry, Redis availability, database connection saturation and backup health. Retain payment-provider references for reconciliation.

## Manual acceptance required

- OTP delivery via the selected real SMS provider, including rate-limit and cookie behaviour across the public HTTPS domains.
- Zarinpal request, cancellation, failure, success, duplicate callback and callback-after-expiry paths in its sandbox/live approval environment.
- Checkout hand-off and the localised EN/FA/DE payment-result pages on desktop and mobile browsers.
- Camera permission denial, loss/recovery, device switching, resizing and resource cleanup on current iOS Safari and Android Chrome devices. VTO calibration remains an assistive visual feature, not an optical-fit guarantee.
- Restore a recent encrypted PostgreSQL backup to an isolated environment and verify application readiness.

## Current release gate

Production requires Kavenegar configuration and an approved `vybern-otp` Lookup template. Do not enable production authentication until one end-to-end OTP delivery and verification has been accepted using the account's live sending capability.

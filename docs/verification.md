# Verification record

This record distinguishes checks completed against the live deployment from checks run against the current local source.

## Live deployment checks

- Frontend: https://savoria-website.vercel.app
- API: https://savoria-api-neon.vercel.app
- The API health and Swagger documentation endpoints respond successfully.
- Production migrations are applied and the public menu contains four categories and 15 dishes.
- The menu API returns 15 dishes with image URLs that respond successfully. The frontend shows a local Savoria placeholder if an image later fails to load.
- GitHub Actions and automatic Vercel production deployments from `main` have been verified.
- Axe 4.10.3 reported no WCAG 2.0 A/AA or WCAG 2.1 A/AA violations on the live Home, Menu, Reservations, Login, or Contact pages.
- Keyboard Tab focuses the Savoria home link with a visible 2.4px focus outline; both menu filters have accessible names.
- Home, menu, reservation, login, and contact pages were checked at 375px, 768px, and 1440px viewport widths; no horizontal overflow was observed.
- Card payments remain disabled because Stripe credentials are not configured. Contact email delivery remains unavailable because SMTP settings are not configured.

## Current source checks

- `npm test`: backend (31 tests) and frontend (13 tests) pass, 44 total.
- `npm run build`: backend and frontend builds pass. Vite reports a non-blocking 759.61 kB main JavaScript chunk (224.28 kB gzip), above its 500 kB advisory threshold.
- `npm run lint --workspace=frontend`: passes without lint warnings.
- `docs/openapi.yaml` parses successfully.
- `git diff --check -- . ':!docs/technical-report.pdf'` passes for source and documentation; generated PDF bytes are excluded from this whitespace check.
- `npx prisma validate --schema backend/prisma/schema.prisma` passes. A local `prisma migrate status` attempt could not connect to `localhost:5432`; the live deployment's two applied migrations were verified in the prior production check.
- The updated secondary text color `#70695f` has a minimum 4.76:1 contrast ratio against the audited light backgrounds.
- Automated route scans and focus checks are not a complete WCAG certification.

## Outstanding evaluation checks

- Production customer, staff, and administrator accounts were provisioned on the configured remote Neon database on 2026-12-09. Their roles and password hashes were verified. The addresses use reserved example.com aliases, so they cannot receive password-reset email; sign-in and role journeys still need a live frontend check.
- Stripe test keys and a webhook signing secret are not configured. Card checkout and webhook verification are pending; cash on delivery remains available.
- SMTP settings are not configured, so contact email delivery is pending.
- Full accessibility certification and production evidence for the advanced workflows remain outstanding.
- Submission metadata, instructor access, team contribution evidence, and the live oral defense require the actual course/team and instructor details.

## Deeper responsive and accessibility review

- Live Playwright browser checks found no horizontal overflow on public Home, Menu, Login, Reservations, Contact, and Cart routes at 375px, 768px, and 1440px.
- Public pages returned no browser console errors during the route scans.
- Form controls on the audited public routes had associated labels or accessible names.
- Five genuine production screenshots were captured on 2026-12-09 at 1440x1000, 768x1024, and 375x812 and embedded in the technical report. No form was submitted; authenticated Checkout, Orders, and Dashboard views remain unverified.
- Authenticated Checkout, Orders, Dashboard and dashboard tables require sign-in with the provisioned role accounts for final live interaction verification.
- The order tracking page now distinguishes its loading, error, and empty states. Automated regression coverage is in `frontend/src/production-readiness.test.tsx`.
- Admin menu management now reads the complete inventory, including unavailable dishes, and supports item creation and availability toggling. Backend authorization and create behavior are covered by `backend/src/app.test.ts`.
- On 2026-12-09, a live sign-in returned HTTP 200, but reload sent the browser to `/login`: the refresh cookie was `SameSite=Lax`, was omitted from the cross-site request to the separate Vercel API origin, and `/auth/refresh` returned 401.
- The source fix sets production refresh cookies to `SameSite=None; Secure`, keeps local cookies `SameSite=Lax`, and checks the production refresh request `Origin` against `CLIENT_URL`. Backend regression tests cover login/rotation cookie attributes and rejection of an untrusted origin. Live post-deployment reload verification remains pending.
- No dialog component is currently implemented as a modal in the audited application; no modal-specific dialog ARIA claim is made.
- Screen-reader, manual keyboard-only, and full color-contrast certification remain manual checks.

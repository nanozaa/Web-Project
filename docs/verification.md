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

- `npm test`: backend (28 tests) and frontend (11 tests) pass, 39 total.
- `npm run build --workspace=frontend`: TypeScript and production frontend build pass.
- `npm run lint --workspace=frontend`: exits successfully with existing warnings for `Date.now` during render and a state update in an effect.
- `docs/openapi.yaml` parses successfully.
- `git diff --check` passes.
- The updated secondary text color `#70695f` has a minimum 4.76:1 contrast ratio against the audited light backgrounds.
- Automated route scans and focus checks are not a complete WCAG certification.

## Outstanding evaluation checks

- Production customer, staff, and administrator accounts have not been provisioned; role flows still need demonstration using unique non-default credentials.
- Stripe test keys and a webhook signing secret are not configured. Card checkout and webhook verification are pending; cash on delivery remains available.
- SMTP settings are not configured, so contact email delivery is pending.
- Full accessibility certification and production evidence for the advanced workflows remain outstanding.
- Submission metadata, instructor access, team contribution evidence, the final technical report, and the live oral defense require the actual course/team and instructor details.

## Deeper responsive and accessibility review

- Live Playwright browser checks found no horizontal overflow on public Home, Menu, Login, Reservations, Contact, and Cart routes at 375px, 768px, and 1440px.
- Public pages returned no browser console errors during the route scans.
- Form controls on the audited public routes had associated labels or accessible names.
- Authenticated Checkout, Orders, Dashboard and dashboard tables require an existing role account for final live interaction verification.
- No dialog component is currently implemented as a modal in the audited application; no modal-specific dialog ARIA claim is made.
- Screen-reader, manual keyboard-only, and full color-contrast certification remain manual checks.

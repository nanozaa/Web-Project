# Verification record

This record distinguishes checks completed against the live deployment from checks run against the current local source.

## Live deployment checks

- Frontend: https://savoria-website.vercel.app
- API: https://savoria-api-neon.vercel.app
- The API health and Swagger documentation endpoints were checked.
- Production migrations are applied and the public menu contains four categories and seven dishes.
- Home, menu, reservation, and login pages were checked at 375px, 768px, and 1440px widths. No horizontal overflow was observed.
- Keyboard navigation reached the home link with a visible 2.4px focus outline.
- Sampled text contrast ratios ranged from 4.84:1 to 10.55:1. This is a spot check, not a complete WCAG audit.
- GitHub Actions passed for commit `b81dd7a`.

## Current source checks

- `npm test`: backend (26 tests) and frontend (7 tests) pass.
- `npm run build`: backend TypeScript and frontend production build pass.
- `npm run lint --workspace=frontend`: exits successfully with existing warnings for `Date.now` during render and a state update in an effect.
- `docs/openapi.yaml` parses successfully.
- `git diff --check` passes.

The payment and contact-readiness changes described in the current source are not included in the live deployment until they are pushed and redeployed.

## Outstanding evaluation checks

- Production customer, staff, and administrator accounts have not been provisioned; role flows still need demonstration using unique non-default credentials.
- Stripe test keys and a webhook signing secret are not configured. Card checkout and webhook verification are therefore pending; cash on delivery remains available.
- SMTP settings are not configured. Contact email delivery is pending.
- Responsive and contrast checks above are manual samples, not a complete accessibility certification.
- Update this record after deploying the current source and completing the outstanding provider and role-flow checks.

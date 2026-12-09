# Official Web Programming Capstone Requirements Checklist

Status meanings: **PASS**, **FAIL**, **BLOCKED** (waiting for credentials/access/manual evidence), or **NOT TESTED**.

## 2. Core technical requirements

| Official requirement | Status | Exact evidence | Remaining action |
|---|---|---|---|
| Modern component-based frontend and reusable UI | PASS | [App.tsx](/D:/Projects/JRN/Web/frontend/src/App.tsx) and [store.ts](/D:/Projects/JRN/Web/frontend/src/store.ts) | None |
| Protected client-side routing | PASS | [App.tsx](/D:/Projects/JRN/Web/frontend/src/App.tsx:147) | None |
| Responsive 1440px, 768px, 375px | BLOCKED | Live public-route Playwright scan found no horizontal overflow; CSS breakpoints are in [index.css](/D:/Projects/JRN/Web/frontend/src/index.css:172) | Verify authenticated Checkout, Orders and Dashboard with role accounts |
| WCAG 2.1 AA keyboard, labels, focus and contrast | BLOCKED | Focus style [index.css](/D:/Projects/JRN/Web/frontend/src/index.css:8); LiveField ARIA [App.tsx](/D:/Projects/JRN/Web/frontend/src/App.tsx:231); automated public-route evidence in [verification.md](/D:/Projects/JRN/Web/docs/verification.md) | Complete keyboard-only, screen-reader and contrast checks |
| Interactive analytical dashboard | PASS | Recharts, metrics and server-backed reports [App.tsx](/D:/Projects/JRN/Web/frontend/src/App.tsx:426) | None |
| Server-side pagination | PASS | Prisma `skip/take` in [app.ts](/D:/Projects/JRN/Web/backend/src/app.ts:351) and [app.ts](/D:/Projects/JRN/Web/backend/src/app.ts:488) | None |
| Multi-criteria filtering | PASS | Menu and order filter schemas and Prisma `where` clauses in [app.ts](/D:/Projects/JRN/Web/backend/src/app.ts:123) | None |
| Real-time form validation | PASS | LiveField and contact validation tests | None |
| REST/GraphQL API, HTTP status codes, `/api/v1`, centralized errors | PASS | [app.ts](/D:/Projects/JRN/Web/backend/src/app.ts:245) | None |
| JWT/login/register and refresh rotation | PASS | [app.ts](/D:/Projects/JRN/Web/backend/src/app.ts:245) | None |
| Three backend roles | PASS | Role middleware and three RoleName values | None |
| Three advanced workflows | BLOCKED | Socket.IO [server.ts](/D:/Projects/JRN/Web/backend/src/server.ts), cron [app.ts](/D:/Projects/JRN/Web/backend/src/app.ts:205), Stripe [app.ts](/D:/Projects/JRN/Web/backend/src/app.ts:152) | Stripe and cron need live credential/test evidence |
| 6+ normalized entities | PASS | 13+ Prisma models | None |
| One-to-many and many-to-many | PASS | Prisma relations and meaningful OrderItem/Review link entities | None |
| Foreign keys and migrations | PASS | Schema and migrations; live migration status is up to date | None |
| Seed scripts | PASS | [seed.ts](/D:/Projects/JRN/Web/backend/prisma/seed.ts), [seed-menu.ts](/D:/Projects/JRN/Web/backend/prisma/seed-menu.ts), [seed-demo-users.ts](/D:/Projects/JRN/Web/backend/prisma/seed-demo-users.ts); production demo roles provisioned and password hashes verified on 2026-12-09 | Test each role through the live frontend |
| Strategic database indexes | PASS | Schema indexes for roles, menus, orders, reservations, reviews and notifications | None |
| OWASP protections | PASS | Prisma, Zod, bcrypt, JWT, Helmet, CORS and rate limiting | Final external penetration test not claimed |
| 15+ automated tests | PASS | Backend 31/31 and frontend 14/14, 45 total | None |
| GitHub/GitLab commit history | PASS | 18 GitHub contributors entries, meaningful commit history | Team contribution verification remains separate |
| Feature branches and PRs | FAIL | Only `main` exists locally/remotely; GitHub PR list is empty | Create real feature branches and reviewed PRs |
| Live HTTPS frontend/backend/cloud DB | PASS | Live frontend/API/health and Neon migration state verified | None |
| Automated CI/CD on push to main | PASS | [ci.yml](/D:/Projects/JRN/Web/.github/workflows/ci.yml); recent GitHub runs succeeded | None |
| README live URLs and architecture | PASS | [README.md](/D:/Projects/JRN/Web/README.md) | None |
| README demo credentials | BLOCKED | Safe provisioning instructions exist; production accounts were created with reserved example.com aliases and credentials were shared privately; passwords are intentionally absent from Git | Test each role; use controlled mailboxes instead if password recovery is needed |
| Final technical report | BLOCKED | [technical-report.md](/D:/Projects/JRN/Web/docs/technical-report.md) and [technical-report.pdf](/D:/Projects/JRN/Web/docs/technical-report.pdf); five genuine production-page screenshots are embedded | Capture authenticated Checkout, Orders, and Dashboard screens using the provisioned roles; add final submission metadata |

## Grading rubric mapping

| Criterion | Marks | Status | Evidence |
|---|---:|---|---|
| 1. System Design & Documentation | 10 | BLOCKED | SRS, ERD, OpenAPI, wireframes and PDF report with five genuine production screenshots exist. Authenticated screens and final submission metadata remain |
| 2. Frontend Engineering & UI/UX | 15 | BLOCKED | Live public pages pass initial viewport and no-overflow checks; authenticated role screens and full accessibility need final manual verification |
| 3. Backend API & Database Depth | 20 | PASS | Versioned Express API, Prisma schema/migrations, server-side pagination/filtering and seed scripts |
| 4. Advanced Features & Complexity | 15 | BLOCKED | Socket.IO, cron and Stripe code/config exist; Stripe and cron require real production evidence |
| 5. Security & Role-Based Auth | 10 | PASS | Three backend roles, bcrypt, JWT, refresh rotation, Helmet, CORS, Zod and rate limiting |
| 6. Online Deployment & DevOps | 15 | PASS | Live HTTPS frontend/backend, Neon database, migrations and successful main-branch CI verified |
| 7. Testing, Git & Oral Defense | 15 | BLOCKED | 43 passing tests and successful CI; real PR workflow, team contribution evidence and oral defense remain |

## Milestones

| Milestone | Status | Evidence/action |
|---|---|---|
| M1 SRS, ERD, API contract, wireframes | PASS | Documents exist under `docs/` |
| M2 Backend, migrations, seed, RBAC, core routes, staging API | PASS | Backend implementation and live API verified |
| M3 Integrated frontend and advanced workflows | BLOCKED | Frontend and workflow code exist; Stripe and cron live evidence remains |
| M4 Hardened production launch, tests, report and defense | BLOCKED | Report/PDF and tests exist; demo accounts, external evidence, Git PR history and oral defense remain |

## Remaining manual actions only

1. Sign in with the provisioned demo accounts and test Customer, Staff and Admin journeys; the example.com aliases cannot receive password-reset email.
2. Configure Stripe test credentials and execute [stripe-verification.md](/D:/Projects/JRN/Web/docs/stripe-verification.md).
3. Confirm a real Vercel Cron invocation using [vercel-cron-verification.md](/D:/Projects/JRN/Web/docs/vercel-cron-verification.md).
4. Verify Checkout, Orders and Dashboard at 375px, 768px and 1440px with role accounts.
5. Complete keyboard-only, screen-reader and manual contrast verification.
6. Create real feature branches and reviewed pull requests.
7. Add the actual team as GitHub collaborators and preserve their verified contribution history.
8. Capture genuine Checkout, Orders, and Dashboard screenshots using the provisioned roles; do not substitute mockups.
9. Confirm the final team list with all members.
10. Add the instructor as repository collaborator and prepare the submission archive.

## Initial audit findings

Fully implemented before this pass:

- Core customer menu/cart/checkout flows
- Role-protected frontend routes
- JWT and refresh-token authentication
- Backend CRUD and ownership checks for private orders/reservations
- Server-side order and menu filtering/pagination
- Analytics, Stripe webhook handling, cron reporting, Socket.IO/polling
- Prisma migrations, seed scripts, Swagger, CI, and deployment configuration

Implemented during this pass:

- Added `DATABASE_URL_UNPOOLED` to the backend environment template
- Added frontend 401 refresh-cookie retry and server logout integration
- Prevented access-token persistence in browser storage
- Prevented checkout with another customer's address
- Rejected duplicate order lines
- Generated collision-resistant order numbers
- Rejected past reservations
- Added dashboard order, reservation, and admin menu-availability controls
- Added complete admin inventory access, menu-item creation, and explicit order loading/error states
- Added automated coverage for private-address ownership, past reservations, cart updates, and dashboard rendering

Remaining external/manual items:

- Configure Stripe test keys and webhook signing secret
- Configure SMTP credentials
- Verify hosted Stripe webhook and scheduled cron execution
- Complete final 375px, 768px, and 1440px interaction checks for every flow

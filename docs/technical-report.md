# Savoria Restaurant Platform - Final Architectural Technical Report

## 1. Introduction

Savoria is a full-stack restaurant ordering and operations platform for customers, staff, and administrators. It provides public menu discovery, account registration and login, cart and checkout operations, order tracking, reservations, reviews, menu administration, operational analytics, payment handling, and scheduled sales reporting.

## 2. Problem statement

The platform replaces disconnected restaurant information and operational processes with a web application that supports the customer experience and internal order, reservation, menu, and reporting workflows. It uses persistent PostgreSQL data and role-aware APIs rather than browser-only authorization.

## 3. Project objectives and scope

The objectives are to deliver a responsive React application, a versioned Express API, normalized Prisma/PostgreSQL persistence, three-role authorization, meaningful advanced workflows, automated testing, cloud deployment, and a documented maintenance process.

The implementation covers customer ordering and reservations, staff operational actions, administrator menu and analytics actions, Stripe-hosted payment configuration, local Socket.IO status updates, hosted polling, and scheduled reporting.

## 4. Team Members

| No. | Student Name | Student ID |
|---|---|---|
| 1 | Hamza Mohamed | 692400194 |
| 2 | Nancy Hesham | 692400616 |
| 3 | Jasmine Mounir | 692400602 |
| 4 | Rahma Hussien | 692400653 |
| 5 | Youssef | Pending |

Youssef's student ID is intentionally recorded as Pending until confirmed. Individual implementation contributions are not assigned here without team verification.

## 5. Functional requirements

- Customers register, sign in, browse/filter menu items, manage a cart, place orders, reserve tables, track orders, and submit reviews.
- Staff and administrators view operational analytics and manage orders and reservations.
- Administrators manage menu records.
- The API validates requests and applies ownership and role checks.
- Cash payment is available. Card payment depends on valid Stripe configuration.
- Local deployments can receive Socket.IO order-status events; hosted Vercel deployments poll every 15 seconds.
- A scheduled job generates an idempotent previous-day sales report.

## 6. Non-functional requirements

- Responsive layouts are implemented for desktop, tablet, and mobile widths.
- Semantic HTML, labels, live status regions, keyboard focus styling, and WCAG-oriented accessibility controls are implemented.
- Passwords are hashed with bcrypt.
- Access JWTs are short-lived and refresh tokens are stored as hashes and rotated.
- API input is validated with Zod and database access uses Prisma.
- The production API uses Helmet, strict CORS, rate limits, HTTPS hosting, and generic production error responses.

## 7. System architecture

![Savoria system architecture](./images/savoria-architecture.svg)

The live frontend is `https://savoria-website.vercel.app`. The live API is `https://savoria-api-neon.vercel.app`, with Swagger at `https://savoria-api-neon.vercel.app/api/docs` and health at `https://savoria-api-neon.vercel.app/api/health`.

## 8. Frontend architecture

The frontend uses React 19, TypeScript, Vite, Tailwind CSS, React Router, Zustand, Lucide icons, and Recharts. Client routing includes protected customer and staff/admin routes. The Zustand store persists cart and authenticated user state while access tokens are kept in memory rather than browser storage.

Important UI locations include menu search/filter/sort, cart and checkout, protected order tracking, reservations, contact form, and a staff/admin dashboard.

## 9. Backend architecture

The backend uses Node.js, Express 5, TypeScript, Zod, Prisma, bcrypt, JSON Web Tokens, cookie parsing, CORS, Helmet, rate limiting, Swagger UI, Stripe, Nodemailer, and optional Socket.IO.

The API is exposed under `/api/v1`. `/api/health` provides liveness. Centralized middleware converts Zod errors to HTTP 400 and hides unexpected internal details in production.

## 10. Database design

The relational Prisma schema contains Role, User, RefreshToken, Address, MenuCategory, MenuItem, Order, OrderItem, Payment, Reservation, Review, Notification, and DailySalesReport.

Relationships include Role-to-User, User-to-RefreshToken/Address/Order/Reservation/Review/Notification, Address-to-Order, Category-to-MenuItem, Order-to-Items/Payment, MenuItem-to-OrderItem/Review, and the cross-model relationships represented by the OrderItem and Review entities.

Strategic indexes cover role lookup, category lookup, menu availability/featured status, order user/status/date, reservation date/time/user, review item/user, and notification user/read state.

Financial values use `Decimal(10,2)` or `Decimal(12,2)`. Prisma migrations are stored under `backend/prisma/migrations`, and seed scripts provide disposable local data and safe non-destructive demo-user provisioning.

See [ERD.md](./ERD.md).

## 11. API architecture

Important endpoint groups include:

- Authentication: registration, login, refresh, and logout
- Categories and menu: public category/menu retrieval and administrator/staff menu updates
- Orders: customer creation/own-listing and staff/admin status updates
- Reservations: customer creation/own-listing and staff/admin status updates
- Reviews: signed-in customer upsert
- Payments: configuration, Checkout session creation, and signed Stripe webhook
- Analytics: operational metrics and paginated daily reports
- Cron: authenticated previous-day report generation

See [openapi.yaml](./openapi.yaml) and Swagger UI.

## 12. Authentication and RBAC

Registration hashes passwords with bcrypt. Login issues a 15-minute access JWT and a 7-day refresh token stored only as a SHA-256 hash in PostgreSQL. The refresh cookie is HTTP-only; production uses `Secure` and `SameSite=None` for the separate Vercel frontend/API domains, while local development retains `SameSite=Lax`. The production refresh endpoint accepts only the configured frontend `Origin`. Refresh revokes the used token and stores a replacement hash.

After a page reload, concurrent protected API requests share one in-flight refresh operation so they do not race refresh-token rotation.

Backend middleware verifies JWTs and role membership. Customers are restricted to their own private orders and reservations. Staff and administrators may manage operational records. Administrator-only menu creation/deletion and staff/admin menu updates are enforced on the server.

## 13. Security implementation

- Prisma provides parameterized database access.
- Zod validates request bodies and filters.
- bcrypt hashes passwords.
- JWT secrets and third-party credentials are environment variables.
- `.env` and local environment files are excluded from Git.
- Helmet supplies browser security headers.
- CORS is restricted to the configured frontend origin.
- Cross-site refresh requests require the configured frontend `Origin`; production refresh cookies are `HttpOnly`, `Secure`, and `SameSite=None`.
- Express rate limiting protects API and contact endpoints.
- Stripe webhooks verify the Stripe-Signature header before payment state changes.
- Unexpected server errors return generic production responses.

## 14. Advanced workflows

### 14.1 Order-status updates

The backend emits Socket.IO events on local server instances. Hosted Vercel serverless instances use a 15-second order polling interval because instance-local Socket.IO rooms cannot be guaranteed across instances.

### 14.2 Daily sales reporting

Vercel Cron invokes `/api/cron/daily-sales` with `Authorization: Bearer CRON_SECRET`. The endpoint calculates the previous UTC day, excludes cancelled orders, upserts one report by date, and persists totals and popular dishes.

### 14.3 Stripe payments

Card checkout is disabled unless both Stripe environment variables are available. The backend creates hosted sessions and the signed webhook marks paid or failed payment state and corresponding order state. Stripe credentials and live test evidence remain external prerequisites.

## 15. Testing strategy

Backend testing uses Jest and Supertest. Frontend testing uses Vitest and Testing Library. The suite includes health checks, validation, authentication guards, role restrictions, menu filtering/pagination, order filtering, Stripe availability, reservation/status restrictions, and daily-report authorization.

Actual final source verification:

- Backend: 31 tests passing
- Frontend: 14 tests passing
- Total: 45 tests passing
- Backend build: passing
- Frontend build: passing; Vite reports a 759.75 kB main JavaScript chunk (224.36 kB gzip), above its 500 kB advisory threshold
- Frontend lint: passing
- Prisma validation: passing
- Production migration status: two applied migrations were verified during the live deployment check. The local migration-status check in this final run was blocked because the configured `localhost:5432` database was unavailable.
- The production Admin login and two consecutive browser reloads were verified after deployment: each reload sent the HTTP-only refresh cookie, `/auth/refresh` returned HTTP 200, and the dashboard remained signed in.

## 16. Deployment architecture

GitHub Actions validates the Prisma schema, generates the client, runs tests, lints the frontend, and builds both workspaces. Pushes to `main` trigger the CI workflow and the configured Vercel deployments.

The frontend and backend are separately deployed to Vercel. The backend uses Neon PostgreSQL with pooled and unpooled URLs. Vercel Cron uses `CRON_SECRET`. Third-party Stripe and SMTP variables are optional and should be configured outside Git.

Verified live endpoints:

- Frontend: `https://savoria-website.vercel.app`
- Backend: `https://savoria-api-neon.vercel.app`
- Health: `https://savoria-api-neon.vercel.app/api/health`
- Swagger: `https://savoria-api-neon.vercel.app/api/docs`

## 17. Screenshot evidence

The following genuine viewport screenshots were captured from the live production frontend on 9 December 2026. Each page returned HTTP 200. No order, reservation, or contact form was submitted.

### Home page - desktop, 1440 by 1000

![Production home page showing the hero, navigation, and seasonal dishes](./images/home-desktop-1440.png)

### Menu - desktop, 1440 by 1000

![Production menu showing search, category and sort filters, and dish cards](./images/menu-desktop-1440.png)

### Reservations - desktop, 1440 by 1000

![Production reservation form; the example date is set to the next day and was not submitted](./images/reservations-desktop-1440.png)

### Home page - mobile, 375 by 812

![Production home page at a 375-pixel mobile viewport](./images/home-mobile-375.png)

### Menu - tablet, 768 by 1024

![Production menu at a 768-pixel tablet viewport](./images/menu-tablet-768.png)

Screenshots for authenticated Checkout, Customer order history, and Staff/Admin dashboards are not included: production demo accounts had not yet been provisioned when these screenshots were captured, and those pages were not represented with mock data. Public-route browser checks also covered the 375px, 768px, and 1440px widths; this visual evidence does not replace manual role-based interaction or accessibility testing.

## 18. Conclusion

Savoria implements a complete customer/staff/admin restaurant platform with a relational database, role-based API security, server-side filtering, dashboard analytics, payment and scheduled-report integrations, automated tests, and HTTPS cloud deployment. The remaining external items are credential-backed Stripe and SMTP configuration, cron and webhook evidence, provisioned demo accounts, team Git contribution evidence, and final demonstration verification.

## 19. Future improvements

Future work could split the dashboard and chart dependencies into lazy-loaded chunks, add production Redis-backed Socket.IO across serverless instances, formal OpenAPI example bodies for every mutation, database-backed address management UI, automated visual regression tests, a WCAG screen-reader audit, and a dedicated jobs/observability dashboard.

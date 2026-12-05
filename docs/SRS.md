# Savoria Software Requirements Specification

## 1. Purpose and scope

Savoria is a full-stack restaurant ordering and operations platform. Customers discover menu items, place and track orders, pay, reserve tables, and review dishes. Staff manage orders and reservations. Administrators and staff use operational analytics and daily sales reports.

This specification covers the web client, versioned REST API, PostgreSQL persistence, payment integration, real-time order updates, and scheduled reporting. It is the project SRS deliverable; course code, team members, instructor, and submission date should be filled in by the team before submission.

## 2. Stakeholders and roles

| Role | Main capabilities |
|---|---|
| Customer | Register/sign in, browse and filter the menu, place orders, pay, follow order status, make reservations, and review dishes |
| Staff | View and update orders, manage reservation status, and view operational analytics |
| Administrator | Staff capabilities plus menu administration and access to operational reporting |
| Evaluator | Review the deployed app, API documentation, demo accounts, repository, and technical report |

Authorization is enforced by backend middleware; frontend route guards are a usability measure and are not the security boundary.

## 3. Functional requirements

### Identity and access

- **FR-01:** A visitor can register with a name, valid email, and password of at least eight characters.
- **FR-02:** The system stores password hashes, not plaintext passwords.
- **FR-03:** Sign-in returns a short-lived access JWT and an HTTP-only refresh cookie. Refresh tokens are stored as hashes and rotated when refreshed.
- **FR-04:** The API distinguishes CUSTOMER, STAFF, and ADMIN roles and denies operations outside the caller's role.
- **FR-05:** Customers can view only their own orders and reservations; staff and administrators can manage operational records.

### Menu and ordering

- **FR-06:** Visitors can list menu items with pagination, text search, category, price range, and sort criteria.
- **FR-07:** A customer can create an order from available menu items. Prices and totals are calculated from database records.
- **FR-08:** A customer can view paginated orders filtered by status, date range, order number, or customer name/email where authorized.
- **FR-09:** Staff and administrators can update order status. Connected local clients receive status updates over Socket.IO; hosted clients refresh order status periodically.
- **FR-10:** A customer can pay by cash or complete hosted Stripe Checkout. Only a verified Stripe webhook can mark a card payment as paid and confirm its order.

### Reservations, reviews, and analytics

- **FR-11:** A signed-in customer can request a reservation; the system rejects a fully booked time slot.
- **FR-12:** Staff and administrators can confirm, cancel, or complete reservations.
- **FR-13:** A signed-in customer can create or update one review per menu item.
- **FR-14:** Staff and administrators can view aggregated revenue, order, customer, and popular-dish metrics.
- **FR-15:** A scheduled, authenticated job generates one persistent sales report per UTC day, including order totals and popular dishes. Re-running the job updates that day's report rather than creating duplicates.

### Operations and validation

- **FR-16:** The API exposes a health endpoint and interactive API documentation.
- **FR-17:** Inputs are validated on the server and invalid requests return HTTP 400 with a structured error.
- **FR-18:** Menu administration requires staff/admin authentication, with create/delete restricted to administrators.

## 4. Data requirements

PostgreSQL is the system of record. Prisma migrations define the schema. The relational model contains Role, User, RefreshToken, Address, MenuCategory, MenuItem, Order, OrderItem, Payment, Reservation, Review, Notification, and DailySalesReport. Foreign keys, unique constraints, indexes, and delete behavior are documented in [ERD.md](./ERD.md) and implemented in `backend/prisma/schema.prisma`.

The full seed script deletes existing application data before inserting local demo accounts and sample orders; do not run it against production data. Production demo roles can be created with unique credentials using the non-destructive `seed:demo-users` script.

## 5. External interfaces

- React single-page web client communicating with `/api/v1`.
- PostgreSQL through Prisma.
- Stripe-hosted Checkout and signed webhooks, when Stripe keys are configured.
- SMTP-backed contact messages, when mail settings are configured.
- Socket.IO for local order-status updates; hosted serverless deployments use polling.
- Vercel Cron calls the authenticated `/api/cron/daily-sales` endpoint once daily.

See [openapi.yaml](./openapi.yaml) for request, response, parameter, and authorization contracts.

## 6. Non-functional requirements

- **Security:** HTTPS in production; Argon2/bcrypt-class password hashing (bcrypt); JWT secrets of at least 32 characters; HTTP-only refresh cookies; role checks on protected APIs; strict configured CORS; Helmet headers; rate limiting; Zod validation; ORM parameterization; and no committed environment secrets.
- **Performance:** Paginated order/menu queries, indexes on common lookups, and bounded request bodies.
- **Availability:** Health checks report API liveness. Database and third-party service failures must be visible to users/operators rather than silently treated as success.
- **Accessibility:** Keyboard-operable controls, visible focus, meaningful labels, semantic structure, and WCAG 2.1 AA contrast. Verify manually with keyboard and contrast tooling.
- **Responsive design:** Verify the primary flows at 375px, 768px, and 1440px widths.
- **Maintainability:** TypeScript, modular UI, versioned API, migration-backed persistence, automated tests, CI, and documented deployment configuration.

## 7. Acceptance criteria

The project is ready for final evaluation when all requirements above have been demonstrated using a deployed HTTPS frontend, backend, and managed database; the migrations have been applied; the CI suite passes; the customer, staff, and administrator flows have been demonstrated with non-default credentials; Stripe test checkout and webhooks have been verified; the API contract and architecture deliverables are complete; and accessibility/responsive checks are recorded in [verification.md](./verification.md).

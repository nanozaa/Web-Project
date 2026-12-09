# Savoria Restaurant Platform

A full-stack restaurant ordering and management system built with React, Vite, Tailwind CSS, Express, TypeScript, PostgreSQL, Prisma, Socket.IO and Stripe.

## Features

- Customer menu browsing, search, filtering, cart and checkout
- JWT access tokens with rotating refresh tokens
- Customer, staff and administrator RBAC
- Real-time Socket.IO order status updates
- Reservation creation and staff/admin status management
- Stripe-hosted card checkout with signed payment webhooks, plus cash on delivery
- Database-backed analytics and Recharts dashboard
- Server-side dashboard order search, status/date filters, and pagination
- Scheduled, idempotent daily sales reports
- Local demo accounts and realistic restaurant seed data
- Swagger/OpenAPI documentation and health endpoint
- Automated backend API and frontend route-guard tests

## Architecture

```mermaid
flowchart LR
  Browser[React + Vite frontend] -->|HTTPS /api/v1| API[Express API on Vercel]
  API -->|Prisma| DB[(Neon PostgreSQL)]
  API --> Stripe[Stripe payments and webhooks]
  Browser -. local real-time .-> Socket[Socket.IO]
  Cron[Vercel Cron] -->|Bearer CRON_SECRET| API
  API -->|Persist daily report| DB
  CI[GitHub Actions] -->|test and build| Repo[GitHub repository]
  Repo --> FrontendHost[Vercel frontend project]
  Repo --> API
```

Live production URLs:

| Service | URL |
|---|---|
| Frontend | https://savoria-website.vercel.app |
| Backend | https://savoria-api-neon.vercel.app |
| API health | https://savoria-api-neon.vercel.app/api/health |
| API docs | https://savoria-api-neon.vercel.app/api/docs |

Both Vercel projects are connected to `nanozaa/Web-Project` on the `main` branch. The frontend root is `frontend` and the API root is `backend`; pushes to `main` trigger production deployments after GitHub Actions CI.

## Team Members

| No. | Student Name | Student ID |
|---|---|---|
| 1 | Hamza Mohamed | 692400194 |
| 2 | Nancy Hesham | 692400616 |
| 3 | Jasmine Mounir | 692400602 |
| 4 | Rahma Hussien | 692400653 |
| 5 | Youssef Mohamed | 692400335 |

These are the submitted team details. Repository commits and individual contributions must be confirmed by the team and must not be inferred from this section.

## Local setup

```bash
npm install

# Configure PostgreSQL and API secrets
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env

cd backend
npx prisma migrate dev --name init
npm run seed
npm run dev

# In a second terminal
cd frontend
npm run dev
```

Open `http://localhost:5173`. Swagger is available at `http://localhost:4000/api/docs`.

## Demo accounts

These shared credentials are for a disposable local development database only:

| Role | Email |
|---|---|
| Administrator | admin@savoria.com |
| Staff | staff@savoria.com |
| Customer | customer@savoria.com |

The production login page does not display these credentials. To create production demo roles, set unique email addresses and three different passwords of at least 20 characters in `backend/.env` using the `DEMO_*` variables, then run `npm run seed:demo-users` from `backend`. The script only creates missing accounts and never resets existing passwords. Do not commit the populated environment file.

### Safe demo-account provisioning

1. Never use the shared local passwords or the destructive `npm run seed` command on production.
2. Put unique values in the six `DEMO_*` variables in `backend/.env`; keep that file untracked.
3. Run:

   ```bash
   cd backend
   npm run seed:demo-users
   ```

4. Share the credentials securely with the evaluator or team; do not publish passwords in GitHub, README, issue trackers, or screenshots.
5. Test one account in the Customer, Staff, and Admin roles. The script creates missing accounts, does not reset existing passwords, and rejects two accounts with the same password.

## Quality checks

```bash
npm test
npm run build
```

`npm test` runs backend API tests and frontend route-guard/readiness tests. The suite currently contains 31 backend tests and 13 frontend tests, including role restrictions, server-side filtering/pagination, production refresh-cookie/origin behavior, admin menu creation/availability, order failure states, and daily report authorization/generation.

Project deliverables: [SRS](docs/SRS.md), [ERD](docs/ERD.md), [OpenAPI contract](docs/openapi.yaml), [requirements checklist](docs/requirements-checklist.md), [final technical report](docs/technical-report.pdf), [technical report source](docs/technical-report.md), [Stripe verification procedure](docs/stripe-verification.md), [Vercel Cron procedure](docs/vercel-cron-verification.md), [verification record](docs/verification.md), and [low-fidelity wireframes](docs/wireframes.md). Contribution and branch workflow: [CONTRIBUTING.md](CONTRIBUTING.md).

## Production deployment

Use Neon for PostgreSQL and Vercel for the frontend. The backend can run on Render or as a Vercel Express Function.

### 1. Create the database

1. Create a Neon PostgreSQL project.
2. Use the pooled connection string as `DATABASE_URL` for the application.
3. Use the unpooled connection string as `DATABASE_URL_UNPOOLED` for Prisma migrations.

The Neon CLI writes these values to the root `.env.local`. For local backend and Prisma commands, keep the same variables in `backend/.env`; both files are ignored by Git.

Apply the database migrations from a machine with access to Neon:

```bash
cd backend
npm run migrate
```

To add missing catalog dishes and repair the two known broken seed-image URLs without overwriting custom images or creating demo accounts, run:

```bash
npm run seed:menu
```

This command is safe to rerun: it inserts missing catalog entries and only replaces the exact old image URLs identified for repair. The full `npm run seed` script is for disposable development databases only; it deletes existing records and creates demo accounts with a shared password.

### 2. Deploy the backend to Render

1. Push this repository to GitHub.
2. In Render, choose **New > Blueprint** and select `render.yaml`.
3. Set `DATABASE_URL` to the Neon pooled connection string.
4. Set `DATABASE_URL_UNPOOLED` to the Neon unpooled connection string for migrations.
5. Set `CLIENT_URL` to the eventual Vercel HTTPS URL.
6. Set unique, long values for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.
7. Optionally set Stripe, Cloudinary and SMTP variables.

The blueprint runs the migration before deployment and exposes `GET /api/health`. Record the resulting Render URL, for example `https://savoria-api.onrender.com`.

### Alternative: deploy the backend to Vercel without a card

The backend exports its Express app for Vercel Functions. The Vercel Hobby plan is free; functions scale on demand instead of running as a persistent server.

1. Create a separate Vercel project from this repository.
2. Set the project root directory to `backend` and use the Express framework preset.
3. Use `npm run build` as the build command; leave the output directory unset.
4. Add `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `CLIENT_URL`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET` in the Vercel project settings. Add Stripe, SMTP, or Cloudinary variables only for the corresponding features.
5. Apply the database migration once from `backend` with `npm run migrate`, using the ignored `backend/.env` file.
6. Add a unique `CRON_SECRET` in Vercel's production environment variables. Vercel Cron uses it to authorize the scheduled `/api/cron/daily-sales` report job configured in `backend/vercel.json`.
7. Copy the backend Vercel URL for the frontend configuration below.

Vercel Functions do not share in-memory Socket.IO rooms between instances. The order page therefore polls for status changes every 15 seconds on hosted deployments; local development can still use Socket.IO. Vercel Cron generates and stores the daily report in PostgreSQL.

### 3. Deploy the frontend to Vercel

1. Import the GitHub repository in Vercel.
2. Set the project root directory to `frontend`.
3. Set `VITE_API_URL=https://YOUR-BACKEND-URL/api/v1` (Render or Vercel).
4. Set `VITE_SOCKET_URL` only when using the Render backend; leave it unset for the Vercel backend.
5. Deploy.
6. Copy the frontend URL and set it as `CLIENT_URL` on the backend host, then redeploy.

The included `frontend/vercel.json` routes React Router paths to `index.html`.

### 4. Configure Stripe

1. Create a Stripe test-mode API key.
2. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in the backend host's production environment.
3. In Stripe, register `https://YOUR-BACKEND-URL/api/v1/payments/webhook` and subscribe to `checkout.session.completed` and `checkout.session.async_payment_failed`.

Card payments use Stripe-hosted Checkout; the signed webhook updates the payment and confirms the order. Until both Stripe keys are configured, card checkout is disabled and cash on delivery remains available. The API never marks a card payment as paid without a verified Stripe webhook.

### 5. Configure the contact form

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `CONTACT_EMAIL` on the backend host. The form returns an explicit unavailable message until all five values are present; it does not claim delivery when email is not configured.

### 6. Verify production

Open:

- `https://savoria-api-neon.vercel.app/api/health`
- `https://savoria-api-neon.vercel.app/api/docs`
- `https://savoria-website.vercel.app`

The production schema is migrated and the public menu is populated. Production demo accounts are not created by default. Use the non-destructive `seed:demo-users` script with unique credentials if evaluator accounts are required; never run the full destructive `npm run seed` script against production.

Database relationships are documented in [docs/ERD.md](docs/ERD.md).

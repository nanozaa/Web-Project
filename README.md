# Savoria Restaurant Platform

A full-stack restaurant ordering and management system built with React, Vite, Tailwind CSS, Express, TypeScript, PostgreSQL, Prisma, Socket.IO and Stripe.

## Features

- Customer menu browsing, search, filtering, cart and checkout
- JWT access tokens with rotating refresh tokens
- Customer, staff and administrator RBAC
- Real-time Socket.IO order status updates
- Reservation creation and staff/admin status management
- Stripe payment intents and webhook handling, plus cash on delivery
- Database-backed analytics and Recharts dashboard
- Server-side dashboard order search, status/date filters, and pagination
- Scheduled, idempotent daily sales reports
- Seeded demo accounts and realistic restaurant data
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

All accounts use `Password123!`:

| Role | Email |
|---|---|
| Administrator | admin@savoria.com |
| Staff | staff@savoria.com |
| Customer | customer@savoria.com |

## Quality checks

```bash
npm test
npm run build
```

`npm test` runs backend API tests and frontend route-guard tests. The backend tests cover health, validation, authentication, RBAC, menu retrieval/filtering, order query behavior, and daily report authorization/generation.

Project deliverables: [SRS](docs/SRS.md), [ERD](docs/ERD.md), [OpenAPI contract](docs/openapi.yaml), and [low-fidelity wireframes](docs/wireframes.md).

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

To populate the production menu without changing existing data or creating demo accounts, run:

```bash
npm run seed:menu
```

This command is safe to rerun. The full `npm run seed` script is for disposable development databases only; it deletes existing records and creates demo accounts with a shared password.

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
4. Add `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `CLIENT_URL`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET` in the Vercel project settings. Add Stripe or Cloudinary variables only if those features are needed.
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
2. Set `STRIPE_SECRET_KEY` on the backend host.
3. In Stripe, register `https://YOUR-BACKEND-URL/api/v1/payments/webhook`.
4. Set `STRIPE_WEBHOOK_SECRET` on the backend host.

Without Stripe credentials, the API uses a local demonstration payment response and clearly marks the payment flow as demo mode.

### 5. Verify production

Open:

- `https://savoria-api-neon.vercel.app/api/health`
- `https://savoria-api-neon.vercel.app/api/docs`
- `https://savoria-website.vercel.app`

The production schema is migrated, but the database has not been seeded, so demo accounts and menu records are not present. The seed script resets existing data and creates accounts with a shared demo password; do not run it against public production data without replacing it with a secure bootstrap process.

Database relationships are documented in [docs/ERD.md](docs/ERD.md).

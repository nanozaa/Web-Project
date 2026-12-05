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
- Seeded demo accounts and realistic restaurant data
- Swagger/OpenAPI documentation and health endpoint
- Automated Jest/Supertest coverage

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

The backend suite contains 16 automated tests covering health, validation, authentication, RBAC, menu retrieval/filtering and refresh behavior.

## Production deployment

Use Neon for PostgreSQL, Render for the backend and Vercel for the frontend.

### 1. Create the database

1. Create a Neon PostgreSQL project.
2. Use the pooled connection string as `DATABASE_URL` for the application.
3. Use the unpooled connection string as `DATABASE_URL_UNPOOLED` for Prisma migrations.

The Neon CLI writes these values to the root `.env.local`. For local backend and Prisma commands, keep the same variables in `backend/.env`; both files are ignored by Git.

Apply and seed the database from a machine with access to the Neon database:

```bash
cd backend
npx prisma migrate deploy
npm run seed
```

Run the seed command only once in production. It replaces demo restaurant data and users.

### 2. Deploy the backend to Render

1. Push this repository to GitHub.
2. In Render, choose **New > Blueprint** and select `render.yaml`.
3. Set `DATABASE_URL` to the Neon pooled connection string.
4. Set `DATABASE_URL_UNPOOLED` to the Neon unpooled connection string for migrations.
5. Set `CLIENT_URL` to the eventual Vercel HTTPS URL.
6. Set unique, long values for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.
7. Optionally set Stripe, Cloudinary and SMTP variables.

The blueprint runs the migration before deployment and exposes `GET /api/health`. Record the resulting Render URL, for example `https://savoria-api.onrender.com`.

### 3. Deploy the frontend to Vercel

1. Import the GitHub repository in Vercel.
2. Set the project root directory to `frontend`.
3. Set `VITE_API_URL=https://YOUR-RENDER-URL/api/v1`.
4. Set `VITE_SOCKET_URL=https://YOUR-RENDER-URL`.
5. Deploy.
6. Copy the Vercel URL, update Render's `CLIENT_URL`, and redeploy the Render service.

The included `frontend/vercel.json` routes React Router paths to `index.html`.

### 4. Configure Stripe

1. Create a Stripe test-mode API key.
2. Set `STRIPE_SECRET_KEY` on Render.
3. In Stripe, register `https://YOUR-RENDER-URL/api/v1/payments/webhook`.
4. Set `STRIPE_WEBHOOK_SECRET` on Render.

Without Stripe credentials, the API uses a local demonstration payment response and clearly marks the payment flow as demo mode.

### 5. Verify production

Open:

- `https://YOUR-RENDER-URL/api/health`
- `https://YOUR-RENDER-URL/api/docs`
- `https://YOUR-VERCEL-URL`

Confirm login, menu loading, checkout, reservation creation and real-time order status updates using the demo accounts.

Database relationships are documented in [docs/ERD.md](docs/ERD.md).

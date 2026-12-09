# Vercel Cron Verification Procedure

## Configuration

The backend configuration is [vercel.json](/D:/Projects/JRN/Web/backend/vercel.json):

- Path: `/api/cron/daily-sales`
- Schedule: `0 9 * * *`
- Authorization: `Authorization: Bearer <CRON_SECRET>`

Set a unique `CRON_SECRET` in the backend Vercel project. Do not commit it.

## Verify configuration

1. Open the Vercel backend project.
2. Confirm the deployed project contains the Cron entry.
3. Confirm `/api/cron/daily-sales` is included in Vercel Cron settings.
4. Confirm the production environment includes `CRON_SECRET`, `DATABASE_URL`, and `DATABASE_URL_UNPOOLED`.

## Trigger and inspect

Wait for the next scheduled execution or use Vercel's manual Cron invocation if available.

For an authorized manual check, send:

```text
GET https://savoria-api-neon.vercel.app/api/cron/daily-sales
Authorization: Bearer <CRON_SECRET>
```

Expected response:

- HTTP 200
- `reportDate`
- `totalOrders`
- `totalRevenue`
- `popularDishes`

## Verify database persistence

The `DailySalesReport` row should:

- Use the previous UTC date
- Have a unique `reportDate`
- Contain the calculated order count
- Contain the calculated revenue
- Contain ordered popular-dish quantities

Cancelled orders are excluded from report calculations.

## Verify idempotency

Invoke the endpoint again with the same UTC date data.

The existing `reportDate` row must be updated, not duplicated. The Prisma `upsert` uses `reportDate` as the unique key.

## Verify authentication and errors

- Missing or incorrect Authorization: HTTP 401
- Missing `CRON_SECRET`: HTTP 503
- Database/generation failure: HTTP 500 through centralized error handling

## Evidence to retain

Record Vercel invocation timestamp, HTTP status, Cron log output, returned report date, database row ID/count, and rerun behavior. Do not record or commit the Cron secret.

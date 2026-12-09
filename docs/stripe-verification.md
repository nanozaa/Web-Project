# Stripe Test-Mode Verification Procedure

## Configure environment variables

Set these only in the backend host environment, never in Git:

- `STRIPE_SECRET_KEY=sk_test_...`
- `STRIPE_WEBHOOK_SECRET=whsec_...`
- `CLIENT_URL=https://savoria-website.vercel.app`

Redeploy the backend after changing variables.

## Register the webhook

In Stripe test mode, create a webhook endpoint for:

`https://savoria-api-neon.vercel.app/api/v1/payments/webhook`

Subscribe to:

- `checkout.session.completed`
- `checkout.session.async_payment_failed`

Copy the generated signing secret into `STRIPE_WEBHOOK_SECRET`.

## Verify Checkout creation

1. Provision and sign in as a Customer.
2. Add at least one menu item to the cart.
3. Open Checkout and select Card payment.
4. Submit the order.
5. Confirm the API creates an order and redirects to a `https://checkout.stripe.com/...` session.

Database evidence:

- Order exists and belongs to the signed-in customer.
- Payment exists with method `CARD` and status `PENDING`.
- The payment `transactionRef` is updated to the Checkout session ID.

## Verify successful payment

Use a Stripe test card such as `4242 4242 4242 4242`, a future expiry, and any valid CVC.

1. Complete Checkout.
2. Open Stripe's webhook delivery log.
3. Confirm `checkout.session.completed` was delivered with a `200` response.
4. Confirm the payment status changed from `PENDING` to `PAID`.
5. Confirm a pending order changed to `CONFIRMED`.

Do not record this as successful until both database changes and the Stripe webhook log are observed.

## Verify signature protection

Send a webhook request without the correct `Stripe-Signature` header or with a deliberately invalid signature.

Expected response:

- Missing signature: HTTP 400
- Invalid signature: HTTP 400
- No payment or order state change

## Verify failed payment

Trigger an asynchronous/payment-failure test in test mode or resend/trigger `checkout.session.async_payment_failed` for a test Checkout session.

Expected:

- Pending payment changes to `FAILED`
- Pending order changes to `CANCELLED`
- The webhook delivery responds HTTP 200

The implementation also rejects card checkout entirely if either Stripe variable is absent.

## Evidence to retain

Record the Stripe event IDs, webhook delivery timestamps, response status, order ID, payment status, order status, and screenshots or a short recording. Do not commit keys or signed webhook payload secrets.

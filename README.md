# ReSell Hub Backend

Express.js + MongoDB backend server for the ReSell Hub marketplace platform, prepared for local execution and Vercel serverless deployment.

## Tech Stack

- **Runtime:** Node.js (CommonJS)
- **Framework:** Express 5 (`express`)
- **Database:** MongoDB (`mongodb` native driver)
- **Authentication:** Better Auth JWT / JWKS verification (`jose-cjs`) with MongoDB-authoritative user and role sync
- **Payments:** Stripe Checkout & Webhook verification (`stripe`)
- **CORS:** `cors`

## Project Structure

```text
├── index.js                      # Express app entry point (local & Vercel serverless)
├── vercel.json                   # Vercel deployment configuration
├── package.json                  # Dependencies and npm scripts
└── src/
    ├── config/                   # Environment, MongoDB, and Stripe configuration
    ├── middleware/               # Auth, CORS, and error handling middleware
    ├── routes/                   # REST API route modules and Stripe webhook handler
    └── utils/                    # Shared helpers and refund recovery worker
```

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables (see `.env.example`):
   - **Required in production:** `MONGODB_URI`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `JWKS_URL`, `JWT_ISSUER`, `JWT_AUDIENCE` (or `BETTER_AUTH_URL`)
   - **Optional:** `NODE_ENV`, `PORT`, `JWT_SECRET`, `ALLOWED_ORIGINS`, `STRIPE_CURRENCY`, `CURRENCY`
3. Start the server locally:
   ```bash
   npm start
   ```
   Or with watch mode for development:
   ```bash
   npm run dev
   ```

## Health Check

- `GET /` returns `Resell Hub Server is running`.

# ReSell Hub Backend

Backend services and REST API for **ReSell Hub**, an online resale marketplace built with Node.js, Express 5, MongoDB, Better Auth JWT/JWKS verification, and Stripe payments. Prepared for both local execution and Vercel serverless deployment.

---

## Table of Contents

- [Project Purpose](#project-purpose)
- [Live URLs & Repositories](#live-urls--repositories)
- [Key Features](#key-features)
- [API Overview](#api-overview)
- [Technologies & NPM Packages](#technologies--npm-packages)
- [Project Structure](#project-structure)
- [Error Handling & Security](#error-handling--security)
- [Environment Configuration & Local Setup](#environment-configuration--local-setup)

---

## Project Purpose

**ReSell Hub Backend** powers the server-side business logic, data persistence, authorization, and payment workflows for the ReSell Hub resale marketplace. Its implemented responsibilities include:

- **Authentication & User Management:** Verifying Better Auth JWT tokens via JWKS (or optional HMAC secret), synchronizing authoritative user status and roles from MongoDB, and managing authenticated user profile retrieval and updates.
- **Product & Category Management:** Managing product listings, search/filtering/sorting/pagination, seller ownership checks, admin product moderation, product reporting, and predefined category seeding and priority ordering.
- **Buyer & Seller Operations:** Supporting buyer wishlists, public seller storefronts and top-rated seller rankings, seller inventory and sales analytics, and buyer/seller order workflows.
- **Orders, Payments & Refunds:** Managing order creation and fulfillment lifecycles, atomic product reservations, Stripe Checkout sessions, raw-body Stripe webhook verification, payment history, buyer disputes, and automatic/recoverable Stripe refunds.
- **Administrative Controls:** Providing admin endpoints for user status management (active/blocked), seller verification badges, product moderation, platform-wide order monitoring, report handling, dispute adjudication, and platform analytics.
- **Frontend–Backend Communication:** Exposing a structured JSON REST API with CORS support, consistent HTTP status codes, and centralized error handling.

---

## Live URLs & Repositories

- **Backend Live URL:** [https://resellhub-server-brown.vercel.app/](https://resellhub-server-brown.vercel.app/)
- **Frontend Live URL:** [https://resell-hub-five.vercel.app/](https://resell-hub-five.vercel.app/)
- **Backend GitHub Repository:** [https://github.com/ahanafintesher/ReSell-Hub-Server](https://github.com/ahanafintesher/ReSell-Hub-Server)
- **Frontend GitHub Repository:** [https://github.com/ahanafintesher/ReSell-Hub](https://github.com/ahanafintesher/ReSell-Hub)

---

## Key Features

- **JWT / JWKS Verification & Authoritative User Sync:**
  - Validates `Authorization: Bearer <token>` headers using `jose-cjs` against the configured Better Auth `JWKS_URL` (or `JWT_SECRET`), enforcing `issuer` and `audience` claims.
  - Queries the MongoDB `user` collection on protected routes to verify the user exists, reject `blocked` accounts (`403 ACCOUNT_BLOCKED`), and apply the database-authoritative role.
  - Provides optional authentication middlewares (`optionalVerifyToken` and `publicOptionalVerifyToken`) for endpoints with role-aware visibility.
- **Role-Based Access Control (RBAC):**
  - Enforces `buyer`, `seller`, and `admin` permissions via `requireRole(...)` along with resource-level ownership validation.
- **User Profiles & Public Seller Showcase:**
  - Allows authenticated users to read (`GET /api/users/profile`) and update (`PATCH /api/users/profile`) permitted fields (`name`, `image`/`photo`, `phone`, `location`) while keeping `email`, `role`, `status`, `_id`, and `createdAt` immutable.
  - Exposes public marketplace statistics (`GET /api/public/stats`), top-rated sellers (`GET /api/sellers/top-rated`), and sanitized public seller profiles (`GET /api/sellers/:sellerEmail`).
- **Products, Moderation, Search & Reporting:**
  - Full product lifecycle (`POST`, `GET`, `PATCH`, `DELETE`) with seller ownership enforcement.
  - Seller-created listings automatically initialize in moderation (`status: "pending"`, `moderationStatus: "pending"`, `isPubliclyVisible: false`), and non-admin callers cannot override moderation or visibility fields.
  - Public `GET /api/products` supports case-insensitive title search, filtering by `category`, `condition`, `status`, and price range (`minPrice`/`maxPrice`), sorting (`price-low-to-high`/`asc`/`price_asc`, `price-high-to-low`/`desc`/`price_desc`, `newest`/`latest`), and bounded pagination (`page`, `limit` up to 100).
  - Supports reporting listings (`POST /api/products/:id/report`) with duplicate pending-report checks.
- **Category Seeding & Ordering:**
  - Idempotently seeds 9 categories on startup (`Electronics`, `Audio`, `Wearables`, `Accessories`, `Fashion`, `Furniture`, `Vehicles`, `Mobile Phones`, `Others`).
  - Serves active categories in predefined business priority order (with `"Others"` always last) and up to 8 featured categories.
- **Wishlist Management:**
  - Enables buyers (and admins) to view, add (with duplicate checks), and remove wishlist items. *(Shopping cart state is not stored on the backend; the API supports wishlist management and direct single-item Stripe Checkout.)*
- **Order Management & Disputes:**
  - Server-authoritative order creation (`POST /api/orders`) that looks up product price/title/seller from MongoDB, blocks self-purchase and unapproved/sold products, and prevents duplicate orders per `paymentId`.
  - Seller order status progression (`accepted`, `rejected`, `processing`, `shipped`, `delivered`) with a guard blocking `shipped`/`delivered` on unpaid orders.
  - Pre-shipment cancellation via both hard delete (`DELETE /api/orders/:orderId`) and soft cancellation (`PATCH /api/orders/:orderId/cancel`), restoring product availability when uncontested and initiating Stripe refunds on paid orders.
  - Buyer dispute submission (`POST /api/orders/:id/dispute`) protected by atomic order-level locking and a unique `disputes.orderId` index.
- **Stripe Checkout, Webhooks & Refund Recovery:**
  - `POST /api/create-checkout-session` derives authoritative pricing from MongoDB, atomically reserves the product for 30 minutes (`status: "reserved"`), and supports resuming an open session for the same buyer.
  - `POST /api/stripe/webhook` parses the raw request buffer before `express.json()`, verifies `stripe-signature`, tracks event idempotency in `processed_events`, validates paid totals, detects duplicate purchases, issues automatic Stripe refunds on double-sales or cancelled orders, and updates order/payment/product records.
  - Includes a durable refund recovery worker (`src/utils/refundRecovery.js`) with atomic claim locks, bounded exponential backoff, and deterministic idempotency keys, plus payment history queries (`GET /api/payments`).
- **Product Reviews & Ratings:**
  - Authenticated review creation (`POST /api/reviews`) with 1–5 rating validation, public review queries by `productId`, and MongoDB aggregation for average product ratings.
- **Seller & Admin Dashboards:**
  - Seller analytics (`GET /api/seller/analytics`) covering earned sales/revenue, monthly trends, top 5 products, fulfillment breakdown, and inventory counts.
  - Admin endpoints for user management, seller verification, product moderation, platform-wide order search/pagination, report resolution, dispute resolution (with Stripe refund execution), platform analytics, and manual refund queue processing.

---

## API Overview

> **Authentication Note:** User sign-up, sign-in, and JWT/JWKS issuance are handled by Better Auth on the frontend/auth service rather than routes in this server. Protected endpoints below require an `Authorization: Bearer <token>` header validated against Better Auth JWKS (or `JWT_SECRET`) and synced with MongoDB.

### Health & Public

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Health check returning `Resell Hub Server is running` | Public |
| `GET` | `/api/public/stats` | Platform totals (products, active sellers, active buyers, completed orders) | Public |
| `GET` | `/api/sellers/top-rated` | Top 10 active sellers sorted by rating and completed sales | Public |
| `GET` | `/api/sellers/:sellerEmail` | Sanitized public seller profile and active listings | Public |

### Users

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users/profile` | Get authenticated user's profile details | Authenticated |
| `PATCH` | `/api/users/profile` | Update permitted profile fields (`name`, `image`/`photo`, `phone`, `location`) | Authenticated |

### Categories

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/categories` | Fetch active categories sorted by predefined priority (aliases: `/api/categories`, `/categories`) | Public |
| `GET` | `/api/v1/featured` | Fetch up to 8 predefined active featured categories (aliases: `/api/featured`, `/featured`) | Public |

### Products

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/products` | List products with search, category/condition/status/price filters, sorting, and pagination | Public (Admin sees all moderation states) |
| `GET` | `/api/products/featured` | Fetch up to 6 available approved products (aliases: `/api/featured-products`, `/api/featured`) | Public |
| `GET` | `/api/products/:id` | Fetch single product details (pending/rejected restricted to owner or admin) | Public (Optional Auth) |
| `GET` | `/api/my-products` | Fetch listings belonging to the authenticated seller (or `sellerInfo` query for admin) | Seller, Admin |
| `POST` | `/api/products` | Create a new product listing (seller submissions start as `pending` moderation) | Seller, Admin |
| `PATCH` | `/api/products/:id` | Update a product listing (owner seller or admin) | Seller, Admin |
| `PATCH` | `/api/products/:id/moderate` | Moderate product status (`approved`/`available`/etc.) | Admin |
| `DELETE` | `/api/products/:id` | Delete a product listing (owner seller or admin) | Seller, Admin |
| `POST` | `/api/products/:id/report` | Report a product listing for review | Authenticated |

### Wishlist

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/wishlist` | Fetch buyer's wishlist items (admin can pass `userInfo`) | Buyer, Admin |
| `POST` | `/api/wishlist` | Add a product to the buyer's wishlist | Buyer, Admin |
| `DELETE` | `/api/wishlist/:id` | Remove an item from wishlist (owner or admin) | Buyer, Admin |

### Seller Analytics

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/seller/analytics` | Fetch sales, revenue, monthly trends, top 5 products, fulfillment & inventory stats | Seller, Admin |

### Orders & Disputes

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/orders` | Create an order with authoritative product/price lookup and duplicate protection | Buyer, Admin |
| `GET` | `/api/buyer/orders` | Fetch orders placed by the buyer | Buyer, Admin |
| `GET` | `/api/seller/orders` | Fetch orders received for the seller's products | Seller, Admin |
| `GET` | `/api/orders/:orderId` | Fetch single order details (buyer, seller, or admin) | Authenticated (Party or Admin) |
| `PATCH` | `/api/orders/:orderId/status` | Update order status (`accepted`, `rejected`, `processing`, `shipped`, `delivered`) | Seller, Admin |
| `PATCH` | `/api/orders/:orderId/cancel` | Soft-cancel a pre-shipment order and trigger Stripe refund if paid | Buyer, Admin |
| `DELETE` | `/api/orders/:orderId` | Hard-cancel/delete a pre-shipment order and restore product availability | Buyer, Admin |
| `POST` | `/api/orders/:id/dispute` | Submit a dispute for an eligible order | Buyer, Admin |
| `GET` | `/api/orders/:id/dispute` | Retrieve the dispute record for an order (buyer, seller, or admin) | Buyer, Seller, Admin |

### Payments & Stripe Webhook

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/create-checkout-session` | Atomically reserve a product (30 min) and create a Stripe Checkout Session | Buyer, Seller, Admin |
| `POST` | `/api/payments` | Record a payment document idempotently by `session_id` | Buyer, Admin |
| `GET` | `/api/payments` | Fetch payment history with search, status filter, and pagination (scoped to own records for non-admins) | Buyer, Seller, Admin |
| `POST` | `/api/stripe/webhook` | Handle Stripe webhook events (`checkout.session.completed`, `checkout.session.expired`, `payment_intent.payment_failed`, `charge.refunded`) | Stripe Signature (`stripe-signature`) |

### Reviews

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/reviews` | Submit a product review with rating validation (`1`–`5`) | Authenticated |
| `GET` | `/api/reviews` | Fetch reviews (optionally filtered by `productId` query parameter) | Public |
| `GET` | `/api/reviews/average-rating` | Calculate average rating for a `productId` (alias: `/api/reviews/avarage-rating`) | Public |

### Admin

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/users` | List all users with safe field projection | Admin |
| `GET` | `/api/admin/users/:id` | Fetch a single user record by ID | Admin |
| `PATCH` | `/api/admin/users/:id/status` | Set user status to `active` or `blocked` | Admin |
| `PATCH` | `/api/admin/users/:id/verify` | Grant or revoke a seller's verification badge | Admin |
| `DELETE` | `/api/admin/users/:id` | Delete a user record | Admin |
| `GET` | `/api/admin/orders` | List all orders with status/paymentStatus filters, search, and pagination | Admin |
| `PATCH` | `/api/admin/products/:id/status` | Moderate a product (`approved`, `rejected`, `pending`, `available`, `sold`) | Admin |
| `GET` | `/api/admin/reports` | List product reports with status filter and pagination | Admin |
| `PATCH` | `/api/admin/reports/:id` | Update report status (`resolved`, `dismissed`, `pending`) with action notes | Admin |
| `GET` | `/api/admin/stats` | Fetch platform KPIs (`totalUsers`, `totalProducts`, `totalOrders`, `totalRevenue`) | Admin |
| `GET` | `/api/admin/analytics` | Fetch platform-wide distributions, trends, and category performance | Admin |
| `GET` | `/api/admin/disputes` | List customer disputes with status filter, search, and pagination | Admin |
| `PATCH` | `/api/admin/disputes/:id/resolve` | Resolve a dispute (`resolved_buyer`, `resolved_seller`, `dismissed`, `resolved`) with refund handling | Admin |
| `POST` | `/api/admin/refunds/process-queue` | Manually trigger processing of the durable pending refund queue | Admin |

---

## Technologies & NPM Packages

### Runtime & Deployment

- **Node.js (CommonJS)** — Server runtime (`"type": "commonjs"` in `package.json`, `node --watch index.js` for local dev watch mode).
- **Vercel (`@vercel/node`)** — Configured in `vercel.json` to route all requests to `index.js`.

### Dependencies (`package.json`)

| Category | Package | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Framework** | `express` | `^5.2.1` | Express 5 HTTP routing, JSON/raw body parsing, and middleware pipeline |
| **Database** | `mongodb` | `^7.3.0` | Official MongoDB native driver for CRUD, indexes, and aggregations |
| **Auth & Security** | `jose-cjs` | `^6.2.3` | CommonJS `jose` library for JWT verification (`jwtVerify`) and remote JWKS (`createRemoteJWKSet`) |
| **Payments** | `stripe` | `^23.0.0` | Stripe Checkout Sessions, webhook signature verification, and refunds |
| **Middleware & CORS** | `cors` | `^2.8.6` | Cross-Origin Resource Sharing middleware |
| **Configuration** | `dotenv` | `^17.4.2` | Loads `.env` environment variables into `process.env` |

*(No `devDependencies` are declared in `package.json`; development watch mode uses Node's built-in `--watch` flag via `npm run dev`.)*

---

## Project Structure

```text
├── index.js                      # Express app entry point (local server & Vercel serverless export)
├── vercel.json                   # Vercel serverless build and routing configuration
├── package.json                  # Project metadata, npm scripts, and dependencies
├── .env.example                  # Environment variable template (placeholders only)
└── src/
    ├── config/
    │   ├── db.js                 # MongoDB client, collections registry, indexes & category seeding
    │   ├── env.js                # Environment variable loading, validation & configuration object
    │   └── stripe.js             # Stripe SDK instance getter/setter
    ├── middleware/
    │   ├── auth.js               # JWT/JWKS verification, MongoDB user sync & role guards
    │   ├── cors.js               # CORS headers, allowed methods & allowed request headers
    │   └── errorHandler.js       # 404 fallback and centralized safe error handler
    ├── routes/
    │   ├── admin.routes.js       # Admin user, product, order, report, dispute, refund & analytics routes
    │   ├── categories.routes.js  # Active and featured categories endpoints with priority sorting
    │   ├── orders.routes.js      # Order placement, retrieval, status updates, cancellation & disputes
    │   ├── payments.routes.js    # Payment recording, payment history & Stripe Checkout sessions
    │   ├── products.routes.js    # Product CRUD, search/filter/sort/pagination, moderation & reporting
    │   ├── public.routes.js      # Public platform stats and seller showcase/profile endpoints
    │   ├── reviews.routes.js     # Product reviews and average rating aggregation endpoints
    │   ├── seller.routes.js      # Seller analytics dashboard endpoint
    │   ├── users.routes.js       # Authenticated user profile retrieval and updates
    │   ├── webhook.routes.js     # Raw-body Stripe webhook processor with idempotency & refunds
    │   └── wishlist.routes.js    # Buyer wishlist CRUD routes
    └── utils/
        ├── helpers.js            # Email extraction, ObjectId validation, regex escaping & Stripe currency math
        └── refundRecovery.js     # Background refund retry worker with atomic locks & exponential backoff
```

---

## Error Handling & Security

- **Token Verification & Authoritative User Lookup:** `verifyToken` validates JWT signatures, expiration, `issuer`, and `audience` via `jose-cjs` (`createRemoteJWKSet` or `JWT_SECRET`), then queries MongoDB's `user` collection so deleted users are rejected (`401`), blocked accounts receive `403` (`ACCOUNT_BLOCKED`), and roles are enforced from the database rather than token claims alone.
- **Role & Ownership Enforcement:** `requireRole` restricts privileged routes to `buyer`, `seller`, or `admin`, and domain handlers verify ownership (e.g., sellers editing/deleting their own products, buyers cancelling/disputing their own orders).
- **Input Validation & Data Sanitization:** Routes validate MongoDB `ObjectId` parameters, request payload types, non-negative prices, rating bounds (`1`–`5`), and bounded pagination (`limit` capped at `100`). Search strings pass through `escapeRegex` (trimmed and truncated to 100 characters) to mitigate ReDoS, and public product/seller responses sanitize `sellerInfo` via `sanitizeSellerPublicInfo`.
- **Centralized Error Handling:** `notFoundHandler` returns `404` JSON responses for unmatched routes, and `errorHandler` logs unhandled errors server-side while returning a generic `"Internal server error"` message for `500` errors when `NODE_ENV === "production"`.
- **CORS Configuration:** `src/middleware/cors.js` configures stateless CORS (`origin: "*"`, `credentials: false`) with explicit `methods` (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`) and `allowedHeaders` (`Content-Type`, `Authorization`, `stripe-signature`, `X-Requested-With`, `Accept`) for Bearer-token API requests.
- **Stripe Webhook & Concurrency Integrity:**
  - `POST /api/stripe/webhook` uses `express.raw({ type: "*/*" })` before `express.json()` and validates `stripe-signature` via `stripe.webhooks.constructEvent`.
  - Unique MongoDB indexes (`orders.paymentId`, `processed_events.eventId`, `disputes.orderId`, `categories.name`) and atomic reservation/claim updates guard against race conditions, duplicate orders, and double-sales.
  - Paid webhook sessions are verified against authoritative product prices in MongoDB before order fulfillment, and duplicate or cancelled-order payments trigger idempotent Stripe refunds.

---

## Environment Configuration & Local Setup

### Prerequisites

- Node.js (v18+ recommended, using native `--watch` for `npm run dev`)
- MongoDB database URI
- Stripe account keys for checkout and webhook verification
- Better Auth JWKS / issuer / audience configuration

### Setup Steps

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Create a `.env` file in the repository root based on `.env.example` (never commit `.env` or secret values).

   | Variable | Required | Description |
   | :--- | :--- | :--- |
   | `MONGODB_URI` | Yes | MongoDB connection string (fatal in production if missing) |
   | `STRIPE_SECRET_KEY` | Recommended / Prod | Stripe secret API key for Checkout Sessions and refunds |
   | `STRIPE_WEBHOOK_SECRET` | Recommended / Prod | Stripe webhook signing secret for `stripe-signature` verification |
   | `JWKS_URL` | Yes (or `JWT_SECRET`) | Better Auth remote JWKS endpoint URL (defaults to `http://localhost:3000/api/auth/jwks`) |
   | `JWT_ISSUER` | Yes | Expected JWT `iss` claim (falls back to `BETTER_AUTH_URL` or `http://localhost:3000`) |
   | `JWT_AUDIENCE` | Yes | Expected JWT `aud` claim (falls back to `BETTER_AUTH_URL` or `http://localhost:3000`) |
   | `BETTER_AUTH_URL` | Optional | Fallback base URL used when `JWT_ISSUER` or `JWT_AUDIENCE` is unset |
   | `JWT_SECRET` | Optional | Direct HMAC secret used instead of `JWKS_URL` when configured |
   | `NODE_ENV` | Optional | Runtime environment (`development`, `production`, or `test`; defaults to `development`) |
   | `PORT` | Optional | Local HTTP port (defaults to `5000`) |
   | `ALLOWED_ORIGINS` | Optional | Comma-separated origins parsed for fallback Stripe redirect origin resolution |
   | `STRIPE_CURRENCY` / `CURRENCY` | Optional | Checkout currency code (defaults to `usd`) |

3. **Run the server:**
   ```bash
   # Production / standard start
   npm start

   # Development watch mode
   npm run dev
   ```

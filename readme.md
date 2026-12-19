# El Netto e-commerce

## Local development

1. Copy `server/.env.example` to `server/.env` and set your MongoDB connection
   string and a unique JWT secret. Never commit `.env` files. Password-reset
   email also requires SMTP settings (`SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, and,
   when required by the provider, `SMTP_USER` and `SMTP_PASSWORD`). SMTP STARTTLS
   is required by default; only disable it for a trusted local mail server.
2. Install backend dependencies and start the API:

   ```sh
   cd server
   npm install
   npm start
   ```

3. In a separate terminal, install frontend dependencies and start Vite:

   ```sh
   cd client
   npm install
   npm run dev
   ```

The frontend defaults to `http://localhost:5000` for the API. Set
`VITE_API_URL` in the frontend environment when using a different API URL.

The backend uses Express, Mongoose, and MongoDB. Configure `MONGO_URI`,
`JWT_SECRET`, and `FRONTEND_URL` in the untracked `server/.env` file.
Optional manual KHQR instructions can be configured with
`KHQR_PAYMENT_INSTRUCTIONS` and `KHQR_QR_IMAGE_URL`. Cash on Delivery is
available by default. KHQR receipts are not automatically verified; an
administrator must inspect the receipt and mark the order paid. An automated
ABA Pay integration is not configured in this project and requires merchant
credentials and the provider's integration/webhook details.

To grant admin access, first register a normal account, then from the `server`
directory run `npm run admin:promote -- your-account@example.com`. This updates
only that account's role in MongoDB; there is no public admin-registration
endpoint. Sign in at `/admin/login`; admin pages and APIs verify the role
server-side.

Customer accounts require a name, email, phone number, and a password of at
least 10 characters containing uppercase and lowercase letters, a number, and
a symbol. Passwords are bcrypt-hashed. Sessions use an HttpOnly cookie; the
optional “Remember me” choice controls whether the cookie persists for seven
days. Without SMTP configuration, forgot-password requests return an explicit
configuration error. For a frontend and API on different sites, configure
`SESSION_SAME_SITE=none` and serve the API over HTTPS.

## API endpoints

The API is available at `http://localhost:5000`. Browser authentication uses the HttpOnly `eln_session` cookie. Non-browser
clients may use `Authorization: Bearer <token>`. Logout increments a per-user
token version, invalidating previously issued JWTs. Admin endpoints require an
active admin account; ordinary users cannot grant themselves admin access.

| Area | Endpoints |
| --- | --- |
| Health | `GET /api/health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/admin/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` |
| Products | `GET /api/products`, `GET /api/products/:id`; admin `POST /api/products`, `PUT`/`PATCH`/`DELETE /api/products/:id` |
| Categories | `GET /api/categories`, `GET /api/categories/:id` |
| Users | Admin `GET /api/users`, `GET /api/users/:id`, `PUT /api/users/:id`, `DELETE /api/users/:id` |
| Orders | Authenticated `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders`; admin `PUT /api/orders/:id/status` |
| Payments | `GET /api/payments/methods`; authenticated `POST /api/payments` and `GET /api/payments/:id` |
| Dashboard | Admin `GET /api/admin/overview`, `/api/admin/products`, `/api/admin/users`, `/api/admin/orders`, `/api/admin/login-history`, `/api/admin/activity` |
| Logs | Admin `GET /api/logs/login-history`, `/api/logs/admin-activities` |

List endpoints support pagination; products and users also support search.
The dashboard adds status/category filters and sorting. Order totals and
inventory changes are calculated by the server, not trusted from the browser.
The storefront requests 12 products per page and filters by the 12 approved
main categories. Category counts are calculated from active MongoDB products.
Subcategories are not part of the catalog API or product forms. Run
`npm run seed:dry-run` from `server` to review the catalog migration; run
`npm run seed` to apply it. The migration keeps products with a clear accessory
classification in their matching category, removes obsolete subcategory data,
and moves unmatched legacy products to the `archivedproducts` collection
without losing their product details. Only the twelve approved category
records remain in the catalog.

With explicit approval, `npm run demo:seed:dry-run` previews and `npm run
demo:seed` fills each category to six active products. These clearly labeled
demo entries have no photos, zero price and stock, and are blocked from
checkout. Replace them with verified product information before launch.

## Admin dashboard

Sign in with the promoted account and open `/admin`. The dashboard reads the
fixed category list and manages products, users, and orders through
authenticated admin API routes. It also shows recorded login attempts and
activity events. Product
images may be supplied by URL or uploaded (JPEG, PNG, or WebP, up to 5 MB);
up to six product images are supported. Payment proof files are stored with
payments and can only be viewed by an authenticated administrator. The current
upload implementation stores files on the server's local disk; configure
persistent storage or a cloud image provider before deploying to ephemeral
hosting.

All dashboard information comes from MongoDB. The storefront does not include
sample-product fallbacks when the API is unavailable. Order totals and stock
are revalidated server-side, duplicate checkout submissions use an
idempotency key, and payments stay pending until an administrator verifies
them. Cash on Delivery works without gateway configuration; KHQR is available
only when its QR image or instructions are configured. The current KHQR flow
collects a receipt for manual review and does not communicate with ABA Pay.

# Buyzen — SmartShop E-Commerce Web Application

A full-stack, responsive e-commerce shopping platform built with modular ES6+ JavaScript, **Supabase** (Authentication & PostgreSQL with Row-Level Security), and **Vercel Serverless API Routes** (`api/*`). Designed to demonstrate an end-to-end online shopping journey: customer authentication, product discovery, wishlist management, shopping bag with promo codes, shipping & billing checkout, simulated payment processing, order confirmation receipts, order history, and an admin store-management console.

---

## Key Features

- **Customer Authentication (Supabase Auth + Instant Demo Login)**
  - Email & password Sign Up / Sign In backed by Supabase Auth (`src/services/auth.js`).
  - Automatic profile creation/sync in `public.profiles` and cart/wishlist merging upon login.
  - **1-Click Demo Shopper Login** for frictionless evaluation without inbox verification.
- **Product Catalogue & Smart Discovery**
  - **156 curated products** across **7 categories** (`Electronics`, `Fashion`, `Shoes`, `Home`, `Watches`, `Beauty`, `Groceries`) stored in Supabase `public.products` and served via `/api/products`.
  - Live search across product names, brands, and categories; filter chips (`All picks`, `New arrivals`, `Good deals`); sorting (`Featured`, `Price: low to high`, `Price: high to low`, `Top rated`).
  - Interactive **Product Detail Modal** with discount percentage, stock indicator, quantity stepper, Add to Bag, and Save to Wishlist.
- **Wishlist & Shopping Bag**
  - Heart toggle on cards and modals, slide-over Wishlist & Bag drawers, and a dedicated `#wishlist` view.
  - Quantity controls (`+`/`−`), live subtotal, free delivery threshold (orders ₹1,499+), and server-validated promo codes (`BUYZEN10`, `WELCOME200`, `FREESHIP`) via `POST /api/promo`.
  - Dual persistence: `localStorage` for instant guest browsing + Supabase Postgres (`wishlists`, `cart_items`) when signed in.
- **Multi-Step Checkout, Billing & Simulated Payment**
  - Dedicated `#checkout` route with Shipping Address form, optional separate Billing Address (with GSTIN support and "Same as shipping" toggle), and sample address quick-fill.
  - Four simulated payment methods (**UPI / QR**, **Credit/Debit Card**, **NetBanking**, **Cash on Delivery**) processed through `POST /api/payments/process` returning a verified transaction ID.
- **Order Confirmation (Thank You) & Printable Receipt**
  - Dedicated `#thank-you` route displaying order number (`BZ-2026-XXXXXX`), payment transaction ID, estimated delivery date, shipping & billing breakdown, itemized receipt, and `Print / Save Receipt`.
- **Customer Account & Admin Back-Office Demo**
  - `#account` dashboard showing profile details, saved default address, and full order history (`GET /api/orders`).
  - **Admin Demo** modal (`#admin`) with live catalog metrics, product Create/Edit/Delete (`POST`/`PUT`/`DELETE /api/products`), and order status updates.
- **Responsive Across All Devices (`320px` to `1440px+`)**
  - Adaptive breakpoints for compact phones (`<=380px`), standard mobile (`<=640px`), phablets (`<=860px`), tablets (`<=1024px`), laptops (`<=1240px`), and wide desktops.
  - Two-row mobile header with full-width search bar, swipeable category cards, touch-friendly `40px+` controls, `16px` mobile form inputs (preventing iOS auto-zoom), and mobile bottom-sheet modals.

---

## Project Architecture

```text
Buyzen-VSCode-Project/
├── api/                          # Vercel Serverless Functions (Node.js)
│   ├── _shared.js                # Shared Supabase config, JSON & request body helpers
│   ├── health.js                 # GET /api/health — API & Supabase connectivity check
│   ├── products.js               # GET/POST/PUT/DELETE /api/products — catalog & admin CRUD
│   ├── promo.js                  # POST /api/promo — server-side promo code validation
│   ├── orders.js                 # GET/POST /api/orders — order creation & Supabase persistence
│   └── payments/
│       └── process.js            # POST /api/payments/process — demo payment gateway
├── src/
│   ├── config/
│   │   └── supabase.js           # Supabase client initialization
│   ├── data/
│   │   └── catalog.js            # 7 categories, 156 products dataset & promo definitions
│   ├── services/
│   │   ├── api.js                # REST client wrapper for /api/* endpoints
│   │   ├── auth.js               # Supabase Auth & Demo Quick Login handlers
│   │   └── store.js              # Central reactive state, Supabase sync & localStorage
│   ├── router/
│   │   └── router.js             # Hash-based SPA module router (#home, #checkout, #thank-you, #account, #wishlist)
│   ├── components/
│   │   ├── accountView.js        # Customer profile & order history view
│   │   ├── adminModal.js         # Admin store-management console
│   │   ├── authModal.js          # Sign In / Sign Up / Demo Login modal
│   │   ├── catalog.js            # Category banners & product grid renderer
│   │   ├── checkoutView.js       # Shipping, billing & payment checkout flow
│   │   ├── drawer.js             # Slide-over Bag, Wishlist & Quick Account drawer
│   │   ├── modal.js              # Modal backdrop & lifecycle controller
│   │   ├── productModal.js       # Product quick-view & quantity selector
│   │   └── thankYouView.js       # Order confirmation & printable receipt view
│   ├── utils/
│   │   └── format.js             # INR currency formatting, XSS escaping, DOM & toast helpers
│   ├── styles/
│   │   └── styles.css            # Responsive storefront, checkout, receipt & print styles
│   └── main.js                   # Application bootstrap & event delegation
├── supabase/
│   ├── schema.sql                # PostgreSQL tables & Row-Level Security (RLS) policies
│   └── seed.sql                  # Seed script for all 156 Buyzen products
├── index.html                    # Semantic HTML5 shell
├── package.json                  # Project metadata & local dev script
├── server.js                     # Zero-dependency local Node.js server (static + /api/*)
├── vercel.json                   # Vercel deployment & header configuration
└── README.md                     # Project documentation
```

---

## Database Schema (Supabase PostgreSQL)

All tables in `public` have **Row-Level Security (RLS)** enabled (`supabase/schema.sql`):

| Table | Purpose | Access Policy |
| :--- | :--- | :--- |
| `public.products` | 156-item store catalog | Public read (`anon`, `authenticated`) |
| `public.profiles` | Customer name, email, phone & default address | Owner-only (`auth.uid() = id`) |
| `public.wishlists` | Saved product IDs per customer | Owner-only (`auth.uid() = user_id`) |
| `public.cart_items` | Persistent shopping bag items & quantities | Owner-only (`auth.uid() = user_id`) |
| `public.orders` | Order totals, payment ref, shipping & billing JSON | Owner-only (`auth.uid() = user_id`) |
| `public.order_items` | Line items linked to each order | Owner-only (`auth.uid() = user_id`) |

---

## API Endpoints

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Verifies API uptime and Supabase product table connectivity |
| `/api/products` | `GET` | Returns catalog products from Supabase (supports `category`, `q`, `filter`, `sort`) |
| `/api/products` | `POST` / `PUT` / `DELETE` | Admin demo product creation, updates, and deletion |
| `/api/promo` | `POST` | Validates promo codes (`BUYZEN10`, `WELCOME200`, `FREESHIP`) and calculates discount |
| `/api/payments/process` | `POST` | Validates UPI / Card / NetBanking / COD demo inputs and returns a transaction ID |
| `/api/orders` | `GET` / `POST` | Fetches authenticated user orders or validates & persists a newly placed order |

---

## Run Locally (VS Code / Terminal)

**Prerequisites:** Node.js `v18+` (no `npm install` required).

1. Open the `Buyzen-VSCode-Project` folder in VS Code.
2. Start the local full-stack server (serves both frontend and `/api/*` endpoints):
   ```bash
   npm start
   ```
3. Open **http://localhost:3000** in your browser.

> **Demo Promo Codes:** `BUYZEN10` (10% off), `WELCOME200` (₹200 off orders ₹999+), `FREESHIP` (free delivery).

---

## Deployment (Vercel)

The repository is pre-configured for zero-config Vercel deployment (`vercel.json` + `api/*` Serverless Functions + static ESM frontend).

- Production URL is served via Vercel with automatic HTTPS and clean routing.
- Environment variables `SUPABASE_URL` and `SUPABASE_ANON_KEY` are configured in Vercel Project Settings (with safe publishable fallbacks in `api/_shared.js` and `src/config/supabase.js`).

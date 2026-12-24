# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Multi-tenant e-commerce SaaS: sellers sign up, create one store each, manage products/categories/storefront from a dashboard, and each store gets a public storefront at `/<store-slug>`. Two independent apps, no root package.json:

- `backend/` — Express 5 + Mongoose 9 REST API (ESM, plain JS), port 5000
- `frontend/` — Next.js 16 App Router + React 19 (React Compiler on) + Tailwind 4, port 3000

Code comments are often in Roman Urdu; keep that style when editing nearby code if it fits.

## Commands

Backend (run in `backend/`):
```bash
npm run dev            # nodemon src/server.js
npm test               # node:test, NODE_ENV=test, --test-concurrency=1
node --test tests/product.test.js                       # single test file
node --test --test-name-pattern="slugify" tests/store.unit.test.js   # single test
npm run lint
npm run seed:plans     # seed Plan documents
npm run seed:admin     # create super_admin from SUPER_ADMIN_EMAIL/PASSWORD
```

Frontend (run in `frontend/`):
```bash
npm run dev | npm run build | npm run lint
```

## Environment

- `backend/.env`: `MONGODB_URI` and `JWT_SECRET` (≥32 chars) are required (`assertEnv` in `src/config/env.js`); also `CLIENT_URL` (CORS origin, and base of seller reset links), `CLOUDINARY_*`, `SUPER_ADMIN_*`, optional `STRIPE_*`, `RESEND_API_KEY`/`EMAIL_FROM`/`APP_NAME`, `STOREFRONT_URL`, `TRUST_PROXY`. See `backend/.env.example`.
- `frontend/.env.local`: `NEXT_PUBLIC_API_URL` (backend origin without `/api`, e.g. `http://localhost:5000`). Server-rendered pages call it directly; the browser calls same-origin `/api/*`, which `src/proxy.js` forwards to it, so login cookies stay first-party when frontend and backend live on different domains.

## Deployment (Vercel, two projects)

- Backend project (root `backend/`): `vercel.json` sends every request to `api/index.js`, which runs `prepare()` from `src/startup.js` (connect Mongo, `Model.init()`, variant backfill, home migration) once per cold start, then hands the request to `app`. `src/server.js` uses the same `prepare()` for `npm run dev`/`npm start`. Vercel caps a request body at 4.5 MB, so product photos are shrunk to ~1.3 MB each before upload. Browser requests reach the backend through `frontend/src/proxy.js` (Next 16 proxy, matcher `/api/:path*`), which adds the visitor's IP as `x-client-ip` signed with `PROXY_SECRET` (same value in both projects); `middleware/clientIp.js` only then uses it as `req.ip`, so rate limits count visitors, not Vercel servers. Request logs carry `clientIp` and redact cookies/`set-cookie`/the secret. Vercel's loader does not support `require()` of ES modules, so `sanitize-html` is pinned to 2.17.3 (2.18 needs ESM-only htmlparser2 12); both apps pin `engines.node` 22.x.
- Frontend project (root `frontend/`): `NEXT_PUBLIC_API_URL` = backend URL (needed at build time for the rewrite). Backend `CLIENT_URL`/`STOREFRONT_URL` = frontend URL. Stripe webhook points at `<backend>/api/webhooks/stripe`.

## Backend architecture

Layering: `routes/` → middleware → `controllers/` → `services/` → `models/`. Routes are mounted in `src/app.js`; `src/server.js` runs `prepare()` (`src/startup.js`: connect Mongo, build indexes, one-time data upgrades) and listens — tests import `app.js` directly via supertest.

- **Auth**: JWT in an httpOnly cookie named `token` (`utils/token.js`). `authenticate` reloads the user from DB on every request (so block/role/storeId changes apply instantly) and sets `req.user`.
- **Roles**: `super_admin`, `store_admin`, `customer` (`models/User.js`). Seller routers apply `authenticate, requireRole("store_admin"), requireStore` at router level. `requireStore` verifies `req.user.storeId` points to a store the user owns, clearing a stale id and returning 409 "Create your store first" otherwise.
- **Tenancy**: every seller query must be scoped by `req.user.storeId`. Store content (home layout, banners, menus, pages, appearance) is embedded in the `Store` document, not separate collections.
- **Storefront**: `routes/storefront.js` exports two routers — `sellerStorefrontRouter` at `/api/storefront` (auth'd editing) and `publicStorefrontRouter` at `/api/public/stores/:slug/...` (no auth, only active stores/visible items).
- **Validation**: zod schemas in `validators/`, applied via `middleware/validate.js` (replaces `req.body` with parsed data; 400 with `details[]`). Some controllers (e.g. products, multipart) call validators manually instead.
- **Errors**: throw `AppError(status, message)` from services and let it propagate (Express 5 forwards async errors) — controllers have no local try/catch. `errorHandler` maps Mongoose `ValidationError`/`CastError` → 400 and E11000 → 409; responses are always `{ error: { message } }`; 500 details are hidden in production.
- **Rate limits**: `middleware/rateLimit.js` (in-memory, disabled when `NODE_ENV=test`) guards login, register and banner uploads. Set `TRUST_PROXY` behind a proxy so `req.ip` is the client IP.
- **Storefront links**: `validators/appearance.js` is the single place that checks banner/menu/page input. Links must be site paths (`/x`, not `//x`) or http(s); images must be https. Menu items have `targetType` page | category | product | custom | none; the storefront only shows links from menus (page `showInHeader/Footer` flags are stored but unused).
- **Plans**: product limit comes from the store's own `planId` (falls back to the `free` plan).
- **Stripe** (`services/stripe.js`, test mode, one platform account; the real key is ignored when `NODE_ENV=test`): card checkout uses a Checkout Session with `ui_mode: "elements"`, so the card form (Payment Element, `features/storefront/cart/CardPayment.js`, themed from the store's `--sf-*` colours) shows on our own checkout page. `POST .../orders` returns `cardPayment { clientSecret, publishableKey }` (`STRIPE_PUBLISHABLE_KEY`, or `STRIPE_PUBLISH_KEY`); card orders need an email. Card orders start as `awaiting_payment` (stock reserved, hidden from the seller's list) and become `pending`+`paid` via the webhook `POST /api/webhooks/stripe` (raw body, mounted before `express.json`) or via `syncCardOrder` when the confirmation page loads (works without webhooks locally). Unpaid/expired sessions cancel the order and restock. Tests swap the client with `setStripeClient(fake)`.
- **Shopper accounts**: `User` role `customer` scoped per store (`emailScope = store:<id>`), cookie `ct_<storeId>` (separate from the seller `token` cookie). `middleware/publicStore.js` provides `loadPublicStore`, `loadCustomer`, `requireCustomer`.
- **Returns** live on `Order.return` (requested → approved → received [restock] → refunded [Stripe refund for card orders]; rejected). **Abandoned carts** are `CheckoutAttempt` docs saved from checkout (`/cart/track`), shown after 30 min unless converted. Sales figures are net of refunds.
- **Coupons** (`services/couponService.js`): percent (rounded to whole rupees) / fixed / free_delivery; validated in `priceCart`, use counted inside the order transaction (`useCoupon`), released on cancel. Order stores `discount` and `coupon`; total = subtotal − discount + delivery. Card orders pass the discount to Stripe as a one-off Stripe coupon.
- **Variants**: `Product.options` (≤3) + `Product.variants` (values follow options order). A pre-validate hook sets product `price`/`comparePrice`/`stock` from active variants, so list/inventory/storefront code can keep using them. Cart lines and order items carry `variantId`/`variantTitle`; stock is taken with `$elemMatch` + `variants.$.stock` and the product total together (`stockTake`/`restockItem` in orderService). Saved option presets live in `Store.attributes`.
- **Content** (`routes/content.js`): blog posts (`BlogPost`), media library (`Media`, Cloudinary folder `saas/<store>/media`), and bulk CSV import (`services/bulkService.js`, rows parsed in the browser, prices in Rupees). Rich text allows `<img>` with https only.
- **Password reset** (`services/passwordResetService.js`): `POST /api/auth/forgot-password|reset-password` (sellers/super admin) and `/api/public/stores/:slug/account/forgot-password|reset-password` (shoppers, per store). Only a SHA-256 hash of the token is stored; 30-minute single-use links; same response for unknown emails. `User.passwordChangedAt` signs out older sessions (`sessionIsStale`, checked in `authenticate` and `loadCustomer`). Emails go through `services/emailService.js` (Resend HTTP API with `RESEND_API_KEY`; without it they are logged, so the link is in the backend console). Tests swap the sender with `setEmailSender`.
- **AI store name ideas** (`services/aiService.js`): `POST /api/stores/name-ideas` (seller, before the store exists; `GET .../status` tells the UI whether it's on). Provider order: **Gemini** (`@google/genai` `interactions.create` with a JSON schema, model `GEMINI_MODEL`, default `gemini-3.8-flash`, free tier) when `GEMINI_API_KEY` is set, else **Claude** (`client.beta.messages.parse`, `claude-opus-5-5`) when `ANTHROPIC_API_KEY` is set, else off. Answers are validated with the same Zod schema. Rate-limited per seller (`aiLimiter`). The seller's text goes inside `<seller_idea>` tags and the system prompt treats it as data. Tests swap clients with `setGeminiClient`/`setAiClient` and never call a real API.
- **Home page layout** (`validators/home.js`, `services/homeService.js`): `Store.home` = `{ announcement: { enabled, messages[≤3] }, sections: [{ id, type, enabled, settings }] }` (Mixed; every type's settings are a zod schema with defaults; unknown fields dropped). Types: `hero` (shows the Banners list), `category_grid`, `product_collection` (newest/best_sellers/sale/category/manual), `product_tabs`, `featured_product`, `promo_banners`, `countdown` (`endsAt` ISO, hidden once ended), `testimonials` and `faq` (start empty, no made-up reviews), `video` (YouTube/Vimeo only, via `videoEmbed`), `blog_posts`, `trust_badges`, `image_text`, `rich_text`. Sections with nothing to show are dropped by `resolveHome`. Edits go to `Store.homeDraft` (`PUT /api/storefront/home/draft`), shoppers see `home` until `POST /home/publish`; `DELETE /home/draft` discards; `GET /home/preview` returns the public home shape built from the draft. `resolveHome` turns sections into render data and drops empty ones; section/announcement links typed as `/products` get the store slug prefixed (`storeHref`). The announcement is in every public store response and rendered by `StoreShell`. Old stores (`sections` array) are converted once at startup by `migrateHomeLayouts()`. Frontend: `features/storefront/home/` (`HomeEditor` at `/dashboard/storefront`, `HomeSections` renderers, live preview iframe at `/[slug]/customize-preview` reloaded via postMessage).
- **Storefront filters** (`services/productFilterService.js`, `GET /api/public/stores/:slug/products`, also used by category pages): `q`, `category` (includes subcategories), `min`/`max` (Rupees), `sale=1`, `inStock=1`, option groups `o.<slug>=value` (OR inside a group, AND across groups, all on the **same active variant** via `variants.keys` tags like `shade:nude`, filled by a pre-validate hook; `backfillVariantKeys()` runs at startup), `sort`, `page`. One `$facet` aggregation returns products and counts; each group's counts ignore its own ticks. Product price filter uses the product's from-price (cheapest active variant). Frontend: `features/storefront/filters/` (URL is the source of truth; `FilterPanel` pushes URL changes). Seller list also takes `status=active|hidden`, `stock=in|out|low` (`LOW_STOCK` = 5), `sale=1`.
- **Super admin**: `routes/admin.js` (`requireRole("super_admin")`); frontend `/admin` route group. Create the account with `npm run seed:admin`; `npm run seed:plans` adds Free and Pro.
- **Orders** (`services/orderService.js`): checkout never trusts client prices — it re-prices from `Product` and reserves stock with a conditional `$inc` inside a transaction (requires a replica set). Order numbers come from `Store.orderSeq` (first order 1001). Status flow: pending → accepted → shipped → delivered, cancel allowed until delivered (restores stock); delivered COD orders become `paid`. The customer confirmation page is protected by a random `accessToken` (no customer accounts yet). Delivery fee/free-over threshold are in `Store.delivery`.
- **Uploads**: dashboard image pickers run files through `frontend/src/lib/prepareImage.js` first (resizes big photos in the browser to WebP/JPEG under ~1.8 MB), so the server's 2 MB multer limit stays. Multer middleware (`productImages`, `bannerImage`, `upload`) → `services/imageService.js` → Cloudinary. Product HTML descriptions are sanitized with `utils/sanitizeDescription.js`. Cloudinary `publicId` is never sent to clients — controllers map docs to response shapes (e.g. `toPublicProduct`).

## Tests

`backend/tests/*.test.js` use `node:test` + `supertest`. Each file sets `process.env` (NODE_ENV, JWT_SECRET, fake Cloudinary keys) **before** dynamically importing `app.js`, and mocks Cloudinary so tests never hit the real account. DB tests (`*.db.test.js`, product, category, dashboard) connect to `MONGODB_URI` with `dbName: "beauty-saas-test"` and are skipped when `MONGODB_URI` is unset; unit tests (`*.unit.test.js`, validator tests) need no DB.

## Frontend architecture

- `frontend/AGENTS.md`: this Next.js version has breaking changes vs. training data — read the relevant guide in `frontend/node_modules/next/dist/docs/` before writing Next.js code, and heed deprecation notices.
- `src/app/` holds thin route files only; real UI lives in `src/features/<domain>/` (auth, store, products, categories, storefront, orders, shell). Import alias `@/*` → `src/*`.
- Product and inventory lists page and search on the server (`?q=&stock=&page=&limit=`); don't filter client-side.
- Route groups: `(public)` login/signup; `(seller)` with a client-side guard layout redirecting to `/login` or `/onboarding` based on `useAuth()`; `(seller)/dashboard` wrapped in `SellerShell` (sidebar/topbar + `StoreProvider` exposing the seller's store). `[slug]/...` is the public storefront, rendered server-side from `/api/public` data.
- `AuthProvider` wraps the whole app in the root layout.
- **Dashboard UI kit**: `src/components/ui` (Button, Field/Input/Select, Card, PageHeader, Badge, Alert, Modal, Drawer, Switch, SegmentedControl). Use these, not ad-hoc class strings. Tokens live in `app/globals.css` (`brand-*` plum palette, Inter). `dark:` only applies under a `.dark` class, which is never set.
- **Storefront themes**: 9 presets in `features/storefront/themes/presets.js` (keys must match `THEME_KEYS` in `backend/src/validators/theme.js`; per-theme starting home layouts are `THEME_STARTERS` in `backend/src/validators/home.js`). A preset sets colors, fonts, radius, `header` (classic/centered/minimal), `buttons` (solid/outline/pill) and `cards` (simple/bordered/shadow). Seller tweaks live in the home layout's `style` (brand color, fonts, corners, buttons, cards, header; "theme" = preset default), so they go through draft/publish; `resolveTheme` merges preset + style. `StoreShell` sets `--sf-*` CSS variables and `data-sf-buttons`/`data-sf-cards` (styled in `globals.css` via `.sf-btn`/`.sf-card`); storefront markup uses the `sf` classes in `sfClasses.js`, never hard-coded colors. A theme may only change the look, never behaviour. Applying a theme (`PUT /api/storefront/theme { key, layout: "keep"|"starter" }`) resets style tweaks; "starter" puts the theme's layout in the home draft. `/<slug>?preview=<key>` previews a theme without saving (ignores tweaks).
- **Suspended stores**: `requireStore` returns 403 `code: STORE_SUSPENDED`; `apiFetch` fires a `store-suspended` event and `SellerShell` shows a locked screen.
- All API calls go through `apiFetch` in `src/lib/api.js` (`credentials: "include"` for the cookie, handles FormData, throws `AppError` with the backend's `error.message`). Each feature has its own `*Api.js` wrapper.
- **Cart & checkout**: cart lives in localStorage per store (`features/storefront/cart/CartProvider`, mounted by `app/[slug]/layout.js`). Displayed prices are only hints: the cart page re-quotes via `POST /api/public/stores/:slug/cart/quote`, and checkout re-prices on the server. Payment is Cash on Delivery or Stripe card (per-store switches in Settings).
- Storefront pages: `/[slug]/products` and category pages (search + filter sidebar/mobile sheet, sort; see Storefront filters), `/[slug]/blog`, account, cart, checkout, orders. Invoices are print-to-PDF pages (`features/invoice/Invoice.js`). Every dashboard page is now a real screen (no `ComingSoonSection` placeholders are routed).

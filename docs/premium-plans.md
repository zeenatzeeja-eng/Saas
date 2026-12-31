# Premium plans: features and workflow

Last updated: 2026-12-28

Sellers pay the platform a monthly plan for extra tools; shoppers never pay the platform anything. Every store starts on **Free**, which stays fully usable, and can upgrade to **Pro** or **Business**.

## Overview

The system has three parts, built in this order:

1. **Rulebook:** each plan's limits and features, stored in the database so the super admin can change them without code.
2. **Gatekeeper:** one check in the backend (the real lock) and the dashboard (the lock badge) that answers "can this store use this feature?"
3. **Payment desk:** the Billing page, Stripe subscriptions and manual bank transfer approval, which change a store's plan.

| Plan | Price (test mode) | Free trial | Who it is for |
| --- | --- | --- | --- |
| Free | Rs 0 | None | New sellers trying the platform |
| Pro | Rs 2,500 / month | 14 days | Growing sellers who need more products, AI and tracking |
| Business | Rs 6,000 / month | 14 days | Larger sellers who need staff accounts, a custom domain and more AI |

## Features by plan

Free keeps every core selling feature; Pro and Business add tools that bring more sales or save time. "Phase" shows when each premium feature gets built.

| Feature | Free | Pro | Business | Phase |
| --- | --- | --- | --- | --- |
| Own store, storefront and checkout | Yes | Yes | Yes | Already built |
| Cash on Delivery and card payments | Yes | Yes | Yes | Already built |
| Orders, invoices, returns, coupons | Yes | Yes | Yes | Already built |
| Home page builder and basic themes | Yes | Yes | Yes | Already built |
| Shopper accounts, blog, filters | Yes | Yes | Yes | Already built |
| Products | 20 | 500 | Unlimited | 1 |
| AI credits per month (product descriptions) | 10 | 200 | 1,000 | 1 |
| Premium themes | No | Yes | Yes | 1 |
| Remove "Powered by" badge | No | Yes | Yes | 1 |
| Facebook Pixel and Google Analytics | No | Yes | Yes | 1 |
| Automatic abandoned-cart emails | No | Yes | Yes | 2 |
| Advanced sales reports and CSV export | No | Yes | Yes | 2 |
| Staff accounts | No | 2 | 10 | 3 |
| Product reviews with photos | No | Yes | Yes | 3 |
| Custom domain (www.mybrand.pk) | No | No | Yes | 3 |

Locked features stay visible in the dashboard with a lock badge and an Upgrade button, so sellers see what they are missing.

## How a seller upgrades

A plan turns on only after Stripe or the super admin confirms payment.

```mermaid
flowchart LR
    A[Upgrade<br/>on Billing page] --> B{Pay how?}
    B -- card --> C[Pay on Stripe<br/>card, 14-day trial]
    C --> D[Webhook<br/>Stripe confirms]
    B -- bank / JazzCash --> E[Send receipt<br/>upload screenshot]
    E --> F[Super admin checks<br/>approves 30 days]
    F -. rejected .-> G[Seller is told why]
    D --> H[Plan active<br/>locks open]
    F --> H
    H --> I[Period ends<br/>not renewed]
    I --> J[Back to Free<br/>data kept]
```

Card payments renew each month through Stripe; bank transfers last 30 days and need a new receipt to renew. When either period ends unpaid, the store moves back to Free with all its data kept.

## When a payment fails or a plan ends

A store that stops paying keeps working on Free limits; no seller data is ever deleted and shoppers never see a broken store.

| Situation | What happens |
| --- | --- |
| Card payment fails | Stripe retries for a few days; the dashboard shows a warning banner |
| Subscription cancelled or bank-transfer period runs out | The store moves to Free at the end of the paid period |
| More products than the Free limit (e.g. 150 of 20) | All products stay live; the seller cannot add new ones until they upgrade |
| Premium theme in use | The store keeps showing it; the seller cannot switch to another premium theme |
| Pixel, Google Analytics, badge removal | Switch off quietly; the settings stay saved for when they upgrade again |
| AI credits | The Free monthly allowance applies from the next request |

Rule: never delete seller data and never break the shopper's experience.

## Build order (phase 1)

Phase 1 takes about two weeks in seven steps; each step leaves the project working and tested before the next starts. Tick a step when it is done.

| Step | What gets built | How it works | Size | Status |
| --- | --- | --- | --- | --- |
| 1. Rulebook | Plan limits and features in the database; subscription status on each store (plan, active / trial / expired, end date) | Plan documents hold the rules; super admin edits them on the admin page | 1 day | [x] Done (2026-12-29) |
| 2. Gatekeeper | One backend check per feature and limit; lock badges and Upgrade buttons in the dashboard | Backend refuses locked API calls; expiry is checked when a store loads, so no timer is needed; testable by switching plans in the admin panel | 1-2 days | [x] Done (2026-12-31) |
| 3. Billing page | Dashboard page with current plan, usage (products 18 / 20, AI credits 7 / 10) and plan comparison | Reads the same rules as the gatekeeper | 1 day | [x] Done (2026-12-31) |
| 4. Payments | Stripe subscriptions in test mode with a 14-day trial; manual bank transfer / JazzCash with receipt upload and admin approval | Only Stripe's signed webhook or the admin's approval changes a plan; webhooks are safe to receive twice | 3-4 days | [x] Done (2026-12-31): 4a card subscriptions, 4b bank transfer / JazzCash |
| 5. Quick premium wins | Product limit from the rulebook, "Powered by" badge removal, premium themes, Facebook Pixel and Google Analytics | Pixel and Analytics accept only an ID that matches a strict pattern, never pasted script code | 2 days | [x] Done (2026-12-31) |
| 6. AI product descriptions | "Write with AI" button on the product form, counted against monthly AI credits | Credit counter per store per month, updated safely so two clicks cannot pass the limit; reuses the Gemini free tier | 1-2 days | [x] Done (2026-12-31) |
| 7. Pricing page | Public /pricing page with Free, Pro and Business and "Try Pro free for 14 days" | Shows only features that exist | 1 day | [ ] Not started |

## Technical design notes

The backend is the only real lock; everything else follows from that.

- **Rules live in data:** the Plan document (`backend/src/models/Plan.js`) holds `priceMonthly` (paisa), `trialDays`, `limits` (`maxProducts` with null = unlimited, `aiCredits`, `staffSeats`) and `features` (on/off switches). Defaults live in `backend/src/config/plans.js`; `syncPlans()` (`backend/src/services/planService.js`, run at startup and by `npm run seed:plans`) creates missing plans and fills missing fields without overwriting admin edits. The super admin edits everything on `/admin/plans`.
- **Subscription on the store:** `Store.subscription` = status (active, trialing, past_due, expired), provider (none, stripe, manual), `currentPeriodEnd`, `trialUsed`, and the Stripe customer and subscription ids (never sent to the browser).
- **One gatekeeper:** a single backend helper answers "can this store use X?" and "how much of Y is left?". Every premium route asks it first and returns "This feature needs the Pro plan" when it says no.
- **Gatekeeper code (step 2):** `backend/src/services/accessService.js` is the only place that decides access. `currentPlan(store)` returns the plan that applies now (an ended period moves the store to Free once, status "expired"; Stripe stores get 3 days of grace for the renewal webhook). `canUse(plan, feature)`, `limitOf(plan, key)`, `assertFeature(storeId, feature)` (403 `PLAN_REQUIRED`) and `assertWithinLimit(storeId, key, used, message)` (403 `PLAN_LIMIT`); both errors carry `requiredPlan`, the cheapest plan that unlocks it. Routes use `requireFeature("tracking")` (`backend/src/middleware/requireFeature.js`). Dashboard: `usePlan()`, `<Locked feature title>` and `<PlanErrorMessage error>` in `frontend/src/features/billing/`.
- **Billing page (step 3):** `GET /api/billing` (`backend/src/services/billingService.js`) returns the current plan (after the expiry check), the subscription, usage (product count) and all plans; `/dashboard/billing` (`frontend/src/features/billing/BillingPage.js`) shows them. Its Upgrade buttons stay disabled until step 4 connects payments. AI credit usage appears in step 6.
- **Card subscriptions (step 4a):** `backend/src/services/subscriptionService.js`. `choosePlan` opens Stripe Checkout (`mode: "subscription"`, PKR monthly price with the plan's Stripe product, made once and saved as `Plan.stripeProductId`; the 14-day trial only if `trialUsed` is false) or, for a store already subscribed by card, switches the subscription item in place with proration. `applySubscription` copies Stripe's state onto the store (trialing/active/past_due keep the plan; canceled/incomplete_expired/paused move it to Free; an old subscription ending never undoes a newer one). Plans change only from Stripe's signed webhook or a subscription fetched from Stripe: the shared endpoint `POST /api/webhooks/stripe` sends `customer.subscription.*` and plan checkouts to `handlePlanEvent`, everything else to orders. `POST /api/billing/checkout/sync` confirms after Checkout (works without webhooks); `POST /api/billing/portal` opens Stripe's customer portal (cancel, change card).
- **Bank transfer / JazzCash / Easypaisa (step 4b):** `backend/src/services/manualPaymentService.js`. The super admin turns it on and writes the account details at `/admin/payments` (`PlatformSetting`, key "main"). A seller sends plan, method, transaction reference and a receipt image (`POST /api/billing/manual`, Cloudinary folder `saas/<store>/receipts`) as a `PaymentRequest` (one pending per store, enforced by a partial unique index; not allowed while paying by card). The admin approves (plan for 30 days, provider "manual"; paying again for the same plan before it ends adds 30 days to the current end) or rejects with a reason the seller sees. Approval/rejection is atomic (only one click wins). When the 30 days end without a new approval, the gatekeeper moves the store to Free.
- **First premium features (step 5):** the public store data (`storeInfo` in `backend/src/services/storefrontService.js`) uses the store's current plan: `showPoweredBy` (Free always shows "Powered by" in the footer; Pro/Business can hide it with `PUT /api/settings/branding`, locked by `requireFeature("removeBranding")`) and `tracking` (Meta Pixel and GA4 IDs from `PUT /api/settings/tracking`, locked by `requireFeature("tracking")`; only IDs in strict formats, never script code; `StoreTracking` builds the tags and skips the seller's previews). Premium themes: `PREMIUM_THEMES` = luxe, botanical, bold, festive (`premium: true` in the frontend presets); applying one needs `premiumThemes`, unless the store already uses it. After a downgrade the badge comes back and tracking stops, but the saved settings and the current theme stay.
- **AI product descriptions (step 6):** "Write with AI" on the product form (`frontend/src/features/products/AiDescriptionWriter.js`) calls `POST /api/products/ai-description` (`backend/src/services/aiWritingService.js`). `takeAiCredit` (accessService) counts one credit in `Store.aiUsage` ({ month "YYYY-MM" UTC, used }) with a single conditional update, so the plan's monthly `aiCredits` limit can't be passed; a failed AI call gives the credit back; a new month starts from 0. The AI (same Gemini/Claude code as store names, `aiService.askAi`) answers in JSON and the server builds escaped HTML (paragraphs + a list), then sanitizes it; the prompt forbids invented facts. Usage shows on the Billing page.
- **Stripe dashboard setup:** add `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted` to the webhook destination (beside the four checkout events); the customer portal is already active in the sandbox.
- **Dashboard locks are only signs:** the frontend reads the same rules to show lock badges, but a browser-only lock can be bypassed with developer tools.
- **Expiry without a timer:** when a store loads, a paid-until date in the past means the store is treated as Free.
- **AI credits:** a counter per store for the current month (for example "2026-12: 7 used"). A new month name starts the count at 0. The counter only increases if it is still under the limit, in one database update, so two clicks at once cannot pass it.
- **Payments are trusted only from the server side:** a plan changes only from Stripe's signed webhook or the super admin's approval, never from the browser saying "I paid". Webhooks must be safe if Stripe sends the same event twice.
- **Security for tracking IDs:** sellers enter only a Pixel or Analytics ID checked against a strict pattern; pasted script code is never accepted.
- **Tests:** use a fake Stripe client (`setStripeClient`), like the existing order tests, so tests never reach Stripe.

## Later phases

Phases 2 and 3 start only after phase 1 works end to end.

| Phase | Features | Why later |
| --- | --- | --- |
| 2 | Automatic abandoned-cart emails; advanced sales reports and CSV export | Need a scheduled job and more order data |
| 3 | Staff accounts with roles; product reviews with photos; custom domain | Bigger changes to login, moderation and hosting (custom domains need the Vercel domains API and DNS steps) |

## Decisions made

| Decision | Choice |
| --- | --- |
| Plans | Free, Pro, Business |
| Prices (test mode, PKR) | Pro Rs 2,500 / month; Business Rs 6,000 / month |
| Payment methods | Stripe card subscription, plus manual bank transfer / JazzCash approved by the super admin |
| Free trial | 14 days of Pro for new sellers |
| AI provider | Gemini free tier with backup models; monthly AI credits per plan protect the free quota |

# Armerd

Free pro-shop software for racquet and court clubs (tennis, badminton, padel, pickleball, basketball).
Clubs get inventory, a point of sale and member billing for free. Their stock powers an online store
for their players, and Armerd earns a platform fee on online orders.

This repository is the full application:

| Area | Who uses it | Path in the app |
| --- | --- | --- |
| Club onboarding | New club owners | `/register?club=1` → `/start` → `/club/:id/setup` |
| Club back office | Owners, managers, cashiers, stringers | `/club/:id` |
| Point of sale | Front desk (tablet friendly) | `/club/:id/pos` |
| Player store | Players, on web and mobile browsers | `/store`, `/store/:slug`, `/cart`, `/me/*` |
| Armerd admin | Armerd ops, support, finance | `/admin` |

## Run it locally

You need Node 22.x and Docker (for Postgres).

```bash
cp server/.env.example server/.env
npm run setup      # installs server and web dependencies
npm run db:up      # starts Postgres on localhost:5432
npm run db:init    # creates tables and loads demo data: the master catalogue, 25 international clubs, and
                   # platform data (markets, admin team, demo orders, payouts) for the admin side
npm run dev        # API on :4000, web app on http://localhost:5173
```

No Docker? Point `server/.env` `DATABASE_URL` at any Postgres 14+ database, then run `npm run db:init`.

To start over with fresh demo data: `npm run db:reset`.

### Demo accounts

Every account uses the password `armerd123`.

| Email | What you'll see |
| --- | --- |
| `admin@armerd.com` | Armerd **Super admin**: everything below |
| `ops@armerd.com`, `support@armerd.com`, `finance@armerd.com` | Armerd team with narrower roles (see *Armerd admin*) |
| `owner@<club>.test` | Owner of any of the 25 international demo clubs, e.g. `owner@lonestar-austin.test` (list in `server/prisma/clubs-data.js`) |
| `owner@riverside.test` | Riverside Racquet Club back office, POS, stringing, returns, members |
| `manager@riverside.test`, `stringer@riverside.test` | Same club as **front desk**: POS, orders, stringing, returns, stock and members, but no settings, team, purchasing, billing or cost prices |
| `anika@player.test` | Player and member M-1042: charge to account, an order ready for pickup, a return in progress |
| `mei@player.test` | Member with a strung racquet order being picked and an open account statement |
| `jordan@player.test` | Guest player with a shipping order |
| `owner@eastgate.test` | A club waiting for go-live review |
| `owner@summit.test` | A club still onboarding |

**Three sign-in pages**, each accepting only its own kind of account (checked on the server after the password):
`/login` for players (the shop header), `/login/club` for club owners and front desk, and `/login/admin` for
the Armerd team (both linked from the shop footer). Club and admin pages send signed-out visitors to their own
sign-in. A club or admin account is refused on the player page, so a club owner who also wants to shop needs a
separate player account.

Try linking a membership as a new player: create an account, open the Riverside store and use
member number `M-1120` with last name `Rao`.

## How it works

**Backend** (`server/`): Node + Express 5, Prisma ORM on PostgreSQL, JWT bearer auth, zod validation.

- **Stock is a ledger.** There is no quantity column on products. Every delivery, sale, cancellation,
  return, stock count, damage write-off and metre of string used is a `StockMovement` row, and stock is
  their sum per variant and location. This gives a full history for every SKU and makes counts auditable.
- **Master catalogue.** `CatalogItem` holds ~590 standard items across ten sports (brand, model, category,
  level, suggested price, and the usual sizes/weights as variants). Clubs search it at Inventory → *Add from
  catalogue*, enter their price and stock per option, and a normal product is created; it is live to players
  as soon as stock exists. Edit `server/prisma/masterCatalog.js` and run `npm --prefix server run db:masters`
  to add or refresh items (clubs' own products are never touched).
- **Who can order from where.** Players set a location (pincode or current location); the shop lists nothing
  until they do. Orders never cross countries or distance, enforced server-side at checkout (`reach()` in
  `src/lib/geo.js`): pickup only within 40 miles of the player; same-day delivery only to an address that
  resolves to the club's own country and sits inside the club's `deliveryRadiusMi`. An address that can't be
  verified is refused. The pincode lookup is zippopotam.us, so a lookup outage blocks delivery orders (pickup
  still works).
- **One order pipeline.** The POS and the online store both call `createOrder` (`src/lib/checkout.js`),
  so stock checks, tax, account limits and stringing rules are identical on every channel. Stock is taken
  when an order is placed and put back if it is cancelled.
- **Order lifecycle** (`src/lib/orders.js`): pickup orders go New → Picking → Ready → Picked up; shipping
  orders go New → Picking → Packed → Shipped → Delivered. Pay-at-pickup orders must be paid before
  hand-over. Every step writes an `OrderEvent` that the player sees as tracking.
- **Returns** are requested by the player within the club's window, received and inspected by staff, then
  approved with a condition (resellable, open box, damaged, defective) and a resolution (refund, store credit,
  exchange). Approval moves the stock and the money in one transaction and logs damage for write-offs or
  vendor claims. Strung racquets and services can't be returned.
- **Member billing.** Members can charge to their club account up to a limit. Charges and payments are
  `AccountEntry` rows; "Run statements" bundles unbilled entries into a monthly `Statement`.
- **Stringing.** Online and POS orders can add stringing to a racquet, which creates a job on the stringing
  board. Finishing a job deducts string metres from the reel and notifies the player.
- **Player account** (`/me`). The dashboard shows what needs doing now: orders ready for pickup (with the club's
  address, phone, hours and directions), orders to track or cancel, a cart reminder, notifications, racquets in the
  shop and "buy again". **Cancelling:** a player can cancel an open order themselves (New, Picking, or a pickup order
  that is Ready) until something can't be undone: a delivery is packed or shipped, or stringing has started. It
  refunds to the original payment method and appears in the club's order history (`cancelability()` in
  `src/lib/orders.js`). Orders list has tabs, search, club filter, paging and one-click reorder; the order page
  has a printable receipt. Account tabs cover profile, email and password changes, saved delivery addresses
  (used at checkout), notification preferences, and club membership. Notifications are saved in-app (the bell) from
  order, stringing and return events (`src/lib/notifyUser.js`); email and SMS go through `notify()`, which only
  logs until a provider is connected. Clubs set their street address, phone and opening hours under Team & settings.
- **Pickup code.** Every online pickup order gets a 6-digit code. The player sees it only on their own order page
  (and dashboard) once the order is Ready; the club must enter it to hand the order over, so the person collecting is
  the person who ordered. 5 wrong tries lock the check. The club admin (or an Armerd admin, with a reason) can verify
  in person instead, and the order history records which way it was done. The code is hidden from every order query by
  default (`omit` in `src/lib/db.js`), so club, admin and CSV views can't leak it; only the player's own order
  views and the hand-over check ask for it (`verifyPickup` in `src/lib/orders.js`).
- **Club back office, beyond the basics.** *Alerts*: a bell (30 s polling, optional chime) and an Orders badge for new
  online orders, player cancellations, returns, low stock and late orders (`src/lib/clubAlerts.js`). *Online store*
  (club admin): pause switch with a message, pickup and delivery on/off, delivery radius, same-day cut-off, minimum
  order, closed days, timezone and return instructions, enforced at checkout (`src/lib/storeStatus.js`); a paused
  club leaves the shop feed. *Reports*: net sales by day, channel, payment, category and product, with margin for the
  club admin only, plus CSV. *Payouts & fees*: what Armerd owes the club, the fee, and disputes. *POS*: discounts
  (front desk capped by the club's staff limit, club admin unlimited), split card + cash (+ account) payments, held sales
  (stored on that device), printable receipts, counter refunds on in-store sales (to the original method, in proportion
  to discount and tax, with a restock choice), and an end-of-day cash-up that compares the till with what's expected.
  *Promotions*: automatic sales and coupon codes (one promotion per order, the biggest discount wins, taken off before
  tax; `src/lib/promos.js`). *Product photos*: JPEG/PNG/WebP uploads checked by content, resized in the browser, saved
  to `server/uploads` and served at `/uploads` (use object storage in production). *Members*: notes, tags and
  messages to members in the app. *Stringing*: a player's previous racquet, string and tension in one tap. *Returns*:
  a printable return slip with the club's instructions.
- **Delivery (run by Armerd).** Clubs only pick and pack; Armerd owns the delivery fee and pays riders
  (the shipping fee is left out of the club's payout and of Armerd's platform fee). *Riders* are a separate account
  type with their own sign-in (footer: Delivery partner sign in / Become a delivery partner), approved by Armerd
  before they can work, and a phone-first app at `/rider` (go online with live location, trips near you, the active
  trip with navigation links, earnings, profile). *Smart batching* (`src/lib/dispatch.js`): when a club packs an
  order it joins an existing trip that hasn't started if its clubs and drops are close and the extra route miles cost
  clearly less than a separate trip, otherwise it starts a new trip; each trip's stops are put in the exact shortest
  order (a club's pickups before its drops), so two orders from one club to neighbouring addresses become one run.
  Limits (orders per trip, pickup and drop radius, minimum saving, longest route) are in Settings. A trip is offered
  to riders nearest first and taken atomically; the first rider to accept gets it. *Handoffs are verified both
  ways*: the club hands a parcel to the rider only against the rider's 4-digit pickup PIN, and the rider completes
  the delivery only with the player's 6-digit delivery code (5 wrong tries lock it; a club admin or Armerd can
  override with a reason). Cancelling an order takes it out of its trip and re-plans the route; failed deliveries
  go to an Armerd queue (retry, cancel, mark delivered). Rider pay is a base amount per delivery plus an amount per
  route mile, set per market (currency-aware). Armerd admin gets a Delivery area (overview with miles saved by
  batching, trips, deliveries, riders) and a "Delivery partners" tab under Users. Demo riders:
  `rider.tom@armerd.test` and `rider.asha@armerd.test` (London), `rider.marcus@armerd.test` (Everett),
  `rider.nina@armerd.test` (awaiting approval); `npm --prefix server run db:delivery` re-creates packed demo orders.
  Drop-off coordinates come from the pincode, so routes are accurate to the pincode area, not the street.
- **Commission slabs** (`src/lib/commission.js`, Settings → Default commission slabs): separate slab tables for pickup and delivery orders. A club's slab comes from its online goods volume last calendar month in USD (steady all month, rewards growth). The rate is taken on goods only, never the delivery fee, and is fixed on each order when placed. Each club can have its own commission: on its admin page, pickup and delivery can each follow the platform slabs or use slabs agreed with that club (one row = a flat rate). Defaults: pickup 5 / 4.5 / 4%, delivery 7 / 6.5 / 6% at $0 / $5k / $20k a month. Clubs see their rates and the next slab on Payouts.
- **Weekly payouts and commission per order.** Club payouts are weekly (Monday to Sunday; Finance picks an ISO week, Armerd generates and marks them paid). Clubs see weekly payouts on Payouts & commission, can open the orders behind any week, and every online order shows the commission taken on it (rate, amount, net to club). Armerd admin sees the same per club under Clubs & onboarding → the club → Orders and commission (filters: completed, in progress, cancelled, delivery failed; pickup or delivery; CSV), and a Commission column in All orders. Cancelled orders carry no commission; card orders are paid through Armerd, pay-at-pickup and account orders are settled by the club.
- **Admin two-step sign-in.** Armerd admins use an authenticator app after their password (required in production, optional in development). Enrolment, recovery codes, lock-out after five wrong codes, and a Super-admin reset for a lost phone: Admin → Security and Users → Armerd team. See DEPLOY.md → Domains.
- **Addresses per audience.** One web build serves `armerd.com` (players), `clubs.armerd.com`, `admin.armerd.com` and `delivery.armerd.com`; each shows only its own portal and keeps its own sign-in (`web/src/portal.js`). Any other address (localhost, preview links) shows everything. See DEPLOY.md → Domains.
- **Receipts and packing slips.** Every order has a printable receipt; delivery orders also get a packing slip for the parcel (recipient, address, items to tick off, no codes). Print on A4 or an 80 mm thermal roll (choice remembered per device) from the order's Receipt and Packing slip buttons. `GET /clubs/:id/orders/:id/print` returns the same data for a tablet app, and `?format=escpos&doc=receipt|slip&paper=58|80` returns ready-to-send thermal printer bytes (see `server/src/lib/escpos.js`). The planned Flutter counter app is described in `docs/CLUB_APP_API.md`.
- **Kilometres.** Distances are stored and routed in miles; countries that use kilometres (India, Canada, Australia; list in `server/src/lib/geo.js` and `web/src/units.js`) see and type km: shop distances, delivery radius (club, admin, market), ordering reach (60 km instead of 40 miles), checkout messages, the rider app, and rider pay, which is per km there. Delivery radius is stored fractionally so a whole-km setting is exact. India is the default country in the location picker and rider sign-up.
- **More Armerd admin tools.** *Finance → Delivery & riders*: delivery fees collected vs rider pay per market (margin and pay saved by batching) and rider payouts (generate from finished trips, mark paid). *Returns*: every return across clubs with an older-than-7-days count. *Announcements*: in-app messages to players, club teams, riders or everyone (country filter for clubs and riders; recipient count shown first; kept in the audit log). *Search*: one box in the sidebar across clubs, people and orders. The overview now flags failed deliveries, orders waiting over 30 min for a rider and rider applications. Admin order pages show the delivery and rider.
- **Armerd admin** (`/admin`, sign in at `/login/admin`). Overview with alerts and a 14-day chart, clubs and
  onboarding (go-live review with approve / send back with feedback, edit any club, create a club for someone,
  change owner), **Users in four tabs** (players, club admins, front desk, Armerd team; with a detail page,
  suspend, password reset and CSV export), all orders with filters and export, the **master catalogue** (add, edit,
  retire, CSV import, and club requests for missing items), **markets** (currency, tax, delivery reach, FX to USD,
  switch a country off), **finance** (period summary, payouts, holds, disputes; online card orders only),
  **analytics** (GMV by country, city, sport, club; top products; searches that found nothing), **settings**
  (platform fee, SLA hours and defaults) and a searchable, exportable audit log. Armerd admin roles limit what each
  person can change: *Super admin* everything; *Operations* clubs, orders, users, catalogue; *Support* orders and
  users; *Finance* payouts, fees and markets (`src/lib/perms.js`). Reading is open to every admin; every change
  needs a reason and is audited. Platform totals add clubs up in USD using each market's FX rate.
- **Currency.** Every club prices in its country's currency (`Club.currency`); the app shows each club's prices in
  it. New clubs take their market's currency and tax. Changing a market never silently reprices existing clubs.
- **Admin oversight.** Armerd admins can read any club's back office ("View as club"). Any change an
  admin makes, on a club or an order, requires a reason, which is written to the `AuditLog` and shown in the
  club's activity log.
- **Two access levels.** *Club admin* (`OWNER`): everything, including team and settings, payouts, purchasing and
  costs, member billing and statements, bulk imports, archiving products and the activity log. *Front desk*
  (`STAFF`, the operator/manager): day-to-day counter work only. Front desk never receives cost prices from the
  API. Enforced server-side with `ownerOnly` / `staffOrOwner` in `src/lib/auth.js`; the UI hides what a role can't
  use, and owner-only pages show a "Club admin only" message.

**Frontend** (`web/`): React 19 + React Router 7 on Vite, no UI framework. Design tokens in
`src/styles.css` match the Armerd design canvas (warm ground, ink, optic-yellow accent; Bricolage Grotesque
and IBM Plex).

### API overview

| Prefix | Purpose |
| --- | --- |
| `POST /api/auth/register`, `/login`, `GET /me` | Accounts |
| `POST /api/clubs`, `GET /api/clubs/templates` | Create a club; category templates |
| `/api/clubs/:clubId/...` | Club back office: `products`, `products/import`, `stock/*`, `pos/sale`, `orders`, `string-jobs`, `returns`, `damages`, `members`, `statements`, `dashboard`, `staff`, `settings`, `activity` |
| `/api/store/...` | Public store: clubs, catalog, product, `join`, `checkout` |
| `/api/me/...` | Player: orders, order tracking, return requests, memberships |
| `/api/admin/...` | Overview and alerts, clubs (status, payouts), all orders (advance, cancel, note), users (suspend), audit |

## Before going live

These are deliberately stubbed so the app runs end to end without accounts:

1. **Payments** (`server/src/lib/payments.js`). The mock provider approves everything. Replace with
   Stripe Connect: each club is a connected account, online charges carry `application_fee_amount`
   (the order's `feeCents`), refunds use `reverse_transfer`. Add Stripe Terminal for card readers on the POS.
   Handle payouts and disputes with Stripe webhooks.
2. **Notifications** (`server/src/lib/notify.js`). Currently logs to the console. Send pickup-ready,
   shipped, stringing-ready and return decisions by SMS or email.
3. **Staff invites** create an account with a temporary password shown once. Switch to an emailed invite link.
4. **Hardening**: rate limits, secure headers, a CORS allowlist and a strong-secret check are done. Still to do: password reset and email verification, move the JWT to an
   httpOnly cookie if you serve web and API from one domain, and set a strong `JWT_SECRET`.
5. **Migrations**: done. See Deploying.
6. **Shipping**: flat fee per club. Add carrier labels and tracking numbers (e.g. Shippo or EasyPost).
7. **Native app**: the player store is responsive and works on phones. A React Native app can reuse the
   same `/api/store` and `/api/me` endpoints.

## Deploying

Launch plan (clubs first, marketplace opens later via Admin → Marketplace launch), Vercel/Netlify test setup, Render blueprint and backups: **DEPLOY.md**.


One Docker image (`Dockerfile`) builds the web app and runs the API, which also serves it. You need that image
running somewhere plus a Postgres database. Everything it reads from the environment is listed in
`server/.env.example`; in production the server **refuses to start** with a weak `JWT_SECRET`, a non-https
`APP_URL`, or S3 storage without a bucket.

- **Database**: `npm --prefix server run db:deploy` applies versioned migrations (`server/prisma/migrations`). The
  container does this on start. Change the schema with `npm --prefix server run db:migrate` in development and
  commit the new migration; use `db:push` only for throwaway local databases. An existing database that was built
  with `db:push` is adopted with `npx prisma migrate resolve --applied 0_init` (run once).
- **First-time setup of a real database**: `db:deploy` then `db:bootstrap` (set `BOOTSTRAP_ADMIN_EMAIL` first). Bootstrap
  creates the category templates, the master catalogue, the markets (only `BOOTSTRAP_MARKETS`, default India, switched
  on) and your first super admin (random password printed once). It adds no demo data and is safe to re-run. The demo
  seed (`db:seed`) is for development only.
- **Backups**: `scripts/backup.sh` writes a compressed dump, keeps the last 14 days and can copy to S3;
  `scripts/restore.sh` restores into an empty database and refuses to touch one that has tables. A round trip is
  tested (row counts match). Also switch on your database provider's automated backups and point-in-time recovery, and
  practise a restore on a scratch database.
- **Integrity**: orders for one club take turns at checkout (a Postgres advisory lock), so two people can't both buy
  the last item; six simultaneous buyers of one unit sold exactly one. The database itself rejects negative money, a
  refund above the amount charged, zero-quantity lines and negative PIN attempts (CHECK constraints). Foreign keys and
  the common list queries are indexed. A daily job deletes old notifications and alerts; orders, money and the audit log
  are never deleted.
- **Connections**: see `DATABASE_URL` notes in `server/.env.example` for pool size and PgBouncer.
- **Photos**: set `STORAGE=s3` plus `S3_BUCKET`, `S3_REGION` (`ap-south-1` is Mumbai), `S3_PUBLIC_URL` and AWS keys
  (or `S3_ENDPOINT` for Cloudflare R2). Local disk is lost on redeploy.
- **Background jobs**: set `JOBS=on`. They sweep unbatched deliveries into trips, take riders offline when their app
  stops reporting a location (15 min), and create last week's club payouts after 02:00 Monday (an admin still marks
  them paid). If you run several copies, a database lock makes each tick run once.
- **Behind a load balancer** set `TRUST_PROXY=1` so sign-in rate limits (20 per 15 min per address in production) see
  the real client. `TZ` decides the payout week and club hours; the image defaults to `Asia/Kolkata`.
- **Health**: `GET /api/health` checks the database (503 if unreachable). Logs are one JSON line per request.


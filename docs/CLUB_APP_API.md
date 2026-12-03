# Club counter app: API guide

For the planned Flutter tablet app (POS, orders and fulfilment, stringing queue, printing). It uses the same server as
the web app. **Every business rule is enforced on the server** (stock, commission, pickup codes, rider PINs, refunds,
discount limits), so the app only sends requests and shows results. Nothing here needs a new backend.

Base URL: `https://<your-api>/api`. All bodies are JSON. Money is integer **minor units** (paise, cents) in the club's
own currency (`club.currency`). Distances are miles; the app converts to km for India (see `web/src/units.js`).

## Signing in

```
POST /auth/login   { "email", "password", "portal": "club" }   ->  { token, user }
GET  /auth/me      (Bearer token)  ->  { user, clubs: [{ id, name, slug, status, role }], ... }
```

- Send `Authorization: Bearer <token>` on every call. Tokens last 30 days. Keep it in the platform's secure storage.
- `role` is `OWNER` (club admin) or `STAFF` (front desk). Hide what a role can't do; the server refuses it anyway (403).
- A person can belong to several clubs: pick one, then use its `id` as `:clubId` below.
- Sign-in is rate limited (20 attempts per 15 minutes per address in production). Show the message the server returns.
- Errors are `{ "error": "message", "details"? }` with 400 (bad input, show `error` to the user), 401 (sign in again),
  403 (not allowed), 404, 409, 429 (slow down). The message is written for people; show it as is.

All club routes live under `/clubs/:clubId`. **Who may call what** is in the table at the end (`OWNER` only, or both).

## The counter flows

### 1. Point of sale
```
GET  /clubs/:id/products?...                  products with variants, price, stock per location (cache it on the device)
GET  /clubs/:id/pos/members?q=...             find a member for "charge to account"
POST /clubs/:id/pos/sale
     { locationId?, membershipId?, customerName?,
       paymentMethod: "CARD" | "CASH" | "ACCOUNT",
       payments?: [{ method, cents }]           // 2 or 3 entries to split a payment; must add up to the total
       discount?: { percent? | cents?, reason? }   // front desk is capped by the club's limit; the server decides
       lines: [{ variantId, qty, stringing?: { stringName, tension, stringVariantId?, metres? } }] }
     -> the completed order (id, number, totals)
```
- Prices, tax and the total are worked out by the server. Show a preview locally if you like, but use the response.
- A "held sale" is only a cart saved on the device. Nothing is sent until the sale completes.
- Stock errors come back as 400 ("Only 2 of X left"). Refresh stock and let the cashier adjust.
- Counter refund of an in-store sale: `POST /clubs/:id/orders/:orderId/refund`. End of day: `GET/POST /clubs/:id/cash-up`.

### 2. Online orders and fulfilment
```
GET  /clubs/:id/orders?status=NEW|PICKING|READY|SHIPPED|COMPLETED|CANCELLED|OPEN&channel=ONLINE
     -> { orders: [...], counts: { NEW: n, ... } }
GET  /clubs/:id/orders/:orderId                          one order with lines, events, delivery and rider
POST /clubs/:id/orders/:orderId/advance                  move to the next step
     { collectWith?: "CARD"|"CASH", note?, pickupCode?, riderPin?, manualReason? }
POST /clubs/:id/orders/:orderId/cancel                   { reason }   (refunds and restocks)
```
`advance` is one endpoint with rules depending on the order:
- **Pickup order, READY -> handed over:** send the player's 6-digit `pickupCode` (the player shows it on their phone).
  The club admin alone may send `manualReason` instead ("checked photo ID").
- **Delivery order, READY -> out for delivery:** Armerd delivers, not the club. Send the rider's 4-digit `riderPin`
  (shown in the rider's app). The order's `delivery.rider.user.name` is the rider expected; show it. Club admin only may
  send `manualReason`.
- A delivery order that is out for delivery can't be completed by the club: the rider does that with the player's code.
- Wrong codes: 400 with "N tries left". After 5 wrong tries the check locks; the club admin verifies in person.
- Collecting payment on a pay-at-pickup order: send `collectWith` with the last step.

### 3. Stringing
```
GET  /clubs/:id/string-jobs?status=...        POST /clubs/:id/string-jobs
POST /clubs/:id/string-jobs/:jobId/advance    GET /clubs/:id/string-history?...   (a player's previous setup)
```

### 4. Alerts (new online orders and more)
```
GET  /clubs/:id/alerts          -> unread count and recent alerts (new online order, cancellation, low stock, late)
POST /clubs/:id/alerts/read     { ids?: [...], all?: true }
```
Today the web app **polls every 30 seconds**. The Flutter app can do the same at first. For instant alerts when a tablet is
asleep, add push notifications (Firebase Cloud Messaging): the server would send a push when it creates an alert
(`lib/clubAlerts.js` is the single place alerts are raised). That is the one backend addition worth planning.

### 5. Printing

```
GET /clubs/:id/orders/:orderId/print                                            structured data (receipt and slip)
GET /clubs/:id/orders/:orderId/print?format=escpos&doc=receipt|slip&paper=58|80
     -> { doc, paper, columns, base64, preview }
```
The second form is what the tablet app uses. `base64` is **ready-to-send ESC/POS printer bytes**: decode it and write it to
the printer, nothing else. `preview` is the same layout as plain text (show it on screen before printing). The server does
the layout, so receipts look the same on every device and the app has no layout code. `paper=58` gives 32 characters per
line, `paper=80` gives 48. Text is plain ASCII (currency shows as `INR 1,234.00`), which every thermal printer prints
correctly. A packing slip is only available for delivery orders (400 otherwise). Neither document contains the player's
delivery code, pickup code or the rider's PIN.

**Connecting to printers from Flutter.** Plugin names change; check what is maintained when you start.
- **Android tablet:** Bluetooth (classic, the common case) and USB (OTG cable) both work with the usual thermal printers.
- **iPad:** iOS only allows **Bluetooth Low Energy (BLE)** printers (or network/Wi-Fi printers, or manufacturer-certified
  "MFi" ones). A Bluetooth-classic printer, or a plain USB printer, **will not work on an iPad at all**. For clubs with
  iPads, buy a printer that lists BLE or Wi-Fi/Ethernet and "iOS supported".
- Whatever the connection, the app sends the same bytes. Keep the connection code behind one small `Printer` interface
  (`connect`, `write(bytes)`, `disconnect`) so each transport (Bluetooth, USB, network) is a separate class.
- Test with the real printers early. Models differ in paper width, code page and cut behaviour.

Customer **receipt** works for every order. **Packing slip**: delivery orders only. The web page
`/club/:id/receipt/:orderId?doc=slip` shows the reference layout for A4 and 80 mm paper.

## Full list of club routes

Generated from `server/src/routes/*.js`. `:id` is the club. **Who**: `both` = club admin and front desk, `owner` = club
admin only. Each route validates its body with zod and returns a readable 400 message; read the route for the exact fields.
Public and player routes (`/store`, `/me`) are not part of the counter app.

**orders**

| Method | Path | Who |
|---|---|---|
| POST | `/clubs/:id/pos/sale` | both |
| GET | `/clubs/:id/pos/members` | both |
| GET | `/clubs/:id/orders` | both |
| GET | `/clubs/:id/orders/:id` | both |
| GET | `/clubs/:id/orders/:id/print` | both |
| POST | `/clubs/:id/orders/:id/advance` | both |
| POST | `/clubs/:id/orders/:id/cancel` | both |

**inventory**

| Method | Path | Who |
|---|---|---|
| GET | `/clubs/:id/products` | both |
| GET | `/clubs/:id/products/:id` | both |
| POST | `/clubs/:id/products` | both |
| PATCH | `/clubs/:id/products/:id` | both |
| DELETE | `/clubs/:id/products/:id` | owner |
| GET | `/clubs/:id/catalog` | both |
| POST | `/clubs/:id/catalog/:itemId/add` | both |
| GET | `/clubs/:id/catalog-requests` | both |
| POST | `/clubs/:id/catalog-requests` | both |
| POST | `/clubs/:id/products/import` | owner |
| POST | `/clubs/:id/stock/receive` | both |
| POST | `/clubs/:id/stock/adjust` | both |
| GET | `/clubs/:id/stock/movements` | both |

**stringing**

| Method | Path | Who |
|---|---|---|
| GET | `/clubs/:id/string-jobs` | both |
| POST | `/clubs/:id/string-jobs` | both |
| POST | `/clubs/:id/string-jobs/:id/advance` | both |

**returns**

| Method | Path | Who |
|---|---|---|
| GET | `/clubs/:id/returns` | both |
| POST | `/clubs/:id/returns/:id/receive` | both |
| POST | `/clubs/:id/returns/:id/decide` | both |
| GET | `/clubs/:id/damages` | both |
| POST | `/clubs/:id/damages` | both |

**billing**

| Method | Path | Who |
|---|---|---|
| GET | `/clubs/:id/members` | both |
| POST | `/clubs/:id/members` | both |
| POST | `/clubs/:id/members/import` | owner |
| GET | `/clubs/:id/members/:id` | both |
| PATCH | `/clubs/:id/members/:id` | owner |
| POST | `/clubs/:id/members/:id/payments` | both |
| POST | `/clubs/:id/statements/run` | owner |
| GET | `/clubs/:id/statements` | both |
| GET | `/clubs/:id/dashboard` | both |

**purchasing**

| Method | Path | Who |
|---|---|---|
| GET | `/clubs/:id/vendors` | owner |
| POST | `/clubs/:id/vendors` | owner |
| GET | `/clubs/:id/purchase-orders` | owner |
| GET | `/clubs/:id/purchase-orders/:id` | owner |
| POST | `/clubs/:id/purchase-orders` | owner |
| PATCH | `/clubs/:id/purchase-orders/:id` | owner |
| POST | `/clubs/:id/purchase-orders/:id/send` | owner |
| POST | `/clubs/:id/purchase-orders/:id/receive` | owner |
| POST | `/clubs/:id/purchase-orders/:id/cancel` | owner |

**clubOps**

| Method | Path | Who |
|---|---|---|
| GET | `/clubs/:id/alerts` | both |
| POST | `/clubs/:id/alerts/read` | both |
| GET | `/clubs/:id/store-settings` | both |
| PATCH | `/clubs/:id/store-settings` | owner |
| POST | `/clubs/:id/closed-days` | owner |
| DELETE | `/clubs/:id/closed-days/:id` | owner |
| GET | `/clubs/:id/reports` | both |
| GET | `/clubs/:id/payouts/orders` | owner |
| GET | `/clubs/:id/payouts` | owner |
| POST | `/clubs/:id/orders/:id/refund` | both |
| GET | `/clubs/:id/cash-up` | both |
| POST | `/clubs/:id/cash-up` | both |
| GET | `/clubs/:id/promotions` | both |
| POST | `/clubs/:id/promotions` | owner |
| PATCH | `/clubs/:id/promotions/:id` | owner |
| DELETE | `/clubs/:id/promotions/:id` | owner |
| POST | `/clubs/:id/products/:id/images` | both |
| DELETE | `/clubs/:id/products/:id/images/:imageId` | both |
| POST | `/clubs/:id/products/:id/images/:imageId/primary` | both |
| PATCH | `/clubs/:id/members/:id/notes` | both |
| POST | `/clubs/:id/members/message` | owner |
| GET | `/clubs/:id/string-history` | both |

**clubs**

| Method | Path | Who |
|---|---|---|
| POST | `/clubs` (create a club; any signed-in user) | any |
| GET | `/clubs/:id/templates` | both |
| GET | `/clubs/:id` | both |
| PATCH | `/clubs/:id/settings` | owner |
| POST | `/clubs/:id/locations` | owner |
| POST | `/clubs/:id/payments/connect` | owner |
| POST | `/clubs/:id/submit` | owner |
| GET | `/clubs/:id/staff` | owner |
| POST | `/clubs/:id/staff` | owner |
| DELETE | `/clubs/:id/staff/:staffId` | owner |
| GET | `/clubs/:id/activity` | owner |

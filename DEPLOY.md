# Go-live checklist (start here)

Phase 1 is "clubs first": clubs use the back office and POS, the player marketplace stays closed. Do these in order.
Everything marked **You** needs your accounts or decisions. A dry run of exactly this setup (fresh database, production
settings, first-time setup, a club signing up, stocking and selling) passes.

**Accounts and decisions (You)**
1. **Code on GitHub.** Push the reviewed code to your connected private repository. Keep `.env`, credentials and uploaded files out of Git.
2. **Neon** (Postgres), region **Singapore**. Copy the *pooled* and the *direct* connection strings.
3. **Vercel**: use one project from the repository root (the root `vercel.json` builds the web app and API together), or use separate API (`server`) and web (`web`) projects as described below. Do not mix the two setups.
4. **Domain**: DNS for armerd.com at your registrar or Cloudflare.
5. **A support mailbox**: `support@armerd.com` is written into sign-in error messages, so it must exist and be read.
6. **Google Maps API key** (Geocoding API enabled, restricted to the geocoding API): turns pincodes into map positions.
   Without it Indian pincodes are not looked up (the free lookup is wrong for India) and each club sets its location from
   a phone or tablet at the club instead, which also works.
7. *(Can wait)* A Cloudflare R2 or AWS S3 bucket for product photos. Photos are only needed once the marketplace opens.
8. **Legal pages**: terms of use and a privacy policy (clubs give you personal details when they sign up). Get them written
   or reviewed, then send them to me to add to the sign-up and footer. This one isn't optional for a public launch.

**Then the setup (30 minutes)**
9. Generate secrets: `openssl rand -hex 32` twice, for `JWT_SECRET` and `TOTP_KEY`, and once more for `CRON_SECRET`. Keep them in a password manager.
10. On your computer, once: apply the database and create your admin (commands in "Testing on Vercel" below, steps 2).
11. Vercel environment: `NODE_ENV=production`, `DATABASE_URL` (pooled + `?pgbouncer=true&connect_timeout=15`), `DIRECT_URL`,
    `JWT_SECRET`, `TOTP_KEY`, `CRON_SECRET`, `ROOT_DOMAIN=armerd.com`, `APP_URL=https://clubs.armerd.com`, `TRUST_PROXY=1`,
    `GOOGLE_MAPS_KEY`. Leave `PAYMENTS` unset (off) and the marketplace stays closed on its own.
12. Attach `armerd.com`, `www`, `clubs`, `admin` and `delivery` to the web project (or the single root project). Add `api` to a separate API project only.
13. Open `https://admin.armerd.com`, sign in, and **set up two-step sign-in** (you are forced to). Save the recovery codes.
14. Check `/api/health` on the API address (or the app address for a single root project), then check each web address once.
15. **Backups**: choose a Neon plan with point-in-time recovery, and run `scripts/backup.sh` once to a place you control.
16. **Uptime alert**: a free monitor (UptimeRobot or similar) on `/api/health` that texts or emails you.

**Then, onboarding the first clubs**
17. Send a club the link `https://clubs.armerd.com`. They sign up (country and pincode are asked), set their location from
    a device at the club (Team & settings), add stock from the catalogue or a spreadsheet, and submit for review.
18. You approve them under Clubs & onboarding. Check their location on the map link first.
19. Sit with the first two or three clubs on their first day. Ask which tablet and printer they have (see CLUB_APP_API.md).

**Not needed yet, needed before opening to players**: payments (Razorpay), email and SMS, GST invoices, the delivery
fleet, and the long-running host. See "Before phase 2" below.

# Launch plan and deployment

## The plan: clubs first, players later

1. **Phase 1: onboard clubs (now).** Clubs use Armerd in their own shop: point of sale, inventory from the master
   catalogue, members and billing, stringing, purchasing, reports. Players can't browse or order yet; they see a
   "coming soon" page and can join a waiting list. Clubs are told their online store opens at launch.
   Because no online orders exist, **payments, delivery, riders, email/SMS and GST invoicing aren't needed yet.**
2. **Phase 2: open the marketplace** once about 25 to 30 clubs are live. In Armerd admin → **Marketplace launch** you
   see clubs live against the target, the waiting list, and a readiness list (payments connected, delivery partners
   approved, legal pages). One button opens it to players. It can be closed again the same way. Armerd admins can
   always see the real shop, to test before opening.

Closed is the default in production. A development server is open so the demo works.

### What phase 1 still needs to be reliable
A club's counter depends on this running, so it matters more than the marketplace does:
- Daily database backups (see "Backups") and a restore you've actually tried.
- A host that stays up. There is **no offline mode**: if a club's internet drops, the POS stops (held sales stay on that
  device). If clubs have poor connections, an offline POS is the next feature to build. Tell me if that's likely.
- Onboarding help: the CSV import and the catalogue picker do the heavy lifting; expect to hand-hold the first clubs.

## Testing on Vercel (or Netlify)

Vercel and Netlify host static sites and short-lived functions, not long-running servers. Use either the repository-root
Vercel configuration for one combined project or the separate web/API projects below. This is for **testing and the
early club phase**; the long-running Docker setup in `render.yaml` is still the better home once delivery and live
payments are on (it runs timers and keeps connections open).

You need three free accounts: **Neon** (Postgres), **Vercel**, and **Cloudflare R2** (photos; optional for a first look).

### One Vercel project (repository-root configuration)

The root `vercel.json` supports a single project: leave **Root Directory** at the repository root and import the project
once. It builds `web/`, serves the API from `api/index.js`, and routes `/api/*` and `/uploads/*` to that function.
Set `NODE_ENV=production`, the pooled `DATABASE_URL`, the direct `DIRECT_URL`, a strong `JWT_SECRET`, `TOTP_KEY`,
`CRON_SECRET`, `TRUST_PROXY=1`, and an HTTPS `APP_URL`. Set `ROOT_DOMAIN=armerd.com` when using the listed custom domains.
Leave `VITE_API_URL` unset because the web app and API share the same origin. `DIRECT_URL` lets the build apply pending
database migrations. For a live production database, leave `DEMO_MODE` off and `PAYMENTS` unset; production then keeps
mock payments off and the marketplace closed by default.

For a club-owner demo, use a separate, empty database and deploy it only to a protected Vercel Preview environment:

1. Apply migrations to that database, then from `server/` run
   `DATABASE_URL="<direct string>" npm run db:seed -- --allow-demo-data`.
2. Set `DEMO_MODE=on` only for that Preview environment. Demo accounts use the documented password `armerd123`;
   enable Vercel Deployment Protection so those accounts cannot be used by the public.
3. Never connect this demo database to the Production environment or enable `DEMO_MODE` for a database with real users.

The demo seed now requires the explicit `--allow-demo-data` flag. The regular local `npm run db:init` and `npm run db:reset`
commands include that flag for their intended demo workflows.

### Two Vercel projects (separate API and web)

Use the following steps instead if you want separate Vercel projects. The API project uses `server/vercel.json`; the web
project uses `web/vercel.json`. In this setup, configure `VITE_API_URL` on the web project as shown below.

1. **Database (Neon).** Create a project in the Singapore region (nearest to India). Copy two connection strings:
   the **pooled** one (host contains `-pooler`) and the **direct** one.
2. **Set up the database once, from your computer:**
   ```
   cd server
   DATABASE_URL="<direct string>" npx prisma migrate deploy
   DATABASE_URL="<direct string>" BOOTSTRAP_ADMIN_EMAIL=you@example.com BOOTSTRAP_MARKETS=IN node prisma/bootstrap.js
   ```
   The second command prints your admin password once.
   For a populated club-owner demo, use a separate, empty demo database instead: apply migrations, then run
   `DATABASE_URL="<direct string>" npm run db:seed -- --allow-demo-data` from `server`. This creates the Riverside demo club and
   its sample inventory, orders, member statement and cash-up history (demo accounts use `armerd123`).
   Point a Vercel Preview deployment at that database and set `DEMO_MODE=on` to allow mock payments and open
   the marketplace. Mock payments do not collect money. Never run `db:reset` or use the demo seed against
   a database containing real clubs or customers; for a production database, use the bootstrap command above.
3. **API project (Vercel).** Import the repository, set **Root Directory = `server`**, framework "Other". Environment variables:
   - `DATABASE_URL` = the pooled string + `?pgbouncer=true&connect_timeout=15`
   - `DIRECT_URL` = the direct string (the build applies new migrations with it)
   - `NODE_ENV=production`, `JWT_SECRET` = 64 random characters (`openssl rand -hex 32`), `TRUST_PROXY=1`
   - `APP_URL` = `https://clubs.armerd.com`, `ROOT_DOMAIN` = `armerd.com` (see Domains below; on a plain test address use `CORS_ORIGINS` = the web address instead)
   - `CRON_SECRET` = any long random string (Vercel sends it to the daily jobs: payouts and cleanup)
   - `STORAGE=s3` plus `S3_BUCKET`, `S3_ENDPOINT`, `S3_PUBLIC_URL`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` for photos.
     Until you set these, photo uploads show a clear "needs storage" message and everything else works.
   Check `https://<api>.vercel.app/api/health` says `"ok": true`.
4. **Web project (Vercel).** Import the same repository again, **Root Directory = `web`**, framework "Vite". One variable:
   `VITE_API_URL` = the API project's address (`https://api.armerd.com`, or its `vercel.app` address while testing). Netlify works the same way: base directory
   `web`, build `npm run build`, publish `dist`, same variable (`web/public/_redirects` handles page refreshes).
5. Open the web address, sign in at `/login/admin`, then **Marketplace launch** should show the marketplace as closed.
6. Invite a test club: it signs up from "Set up your club", you approve it under Clubs & onboarding.

Limits to know on this setup: a request can run at most 30 seconds, the per-minute background jobs (delivery grouping,
taking idle riders offline) don't run (only the daily ones do; they aren't needed until delivery is live), and the
API starts cold after quiet periods, so the first request can be slow.

## Domains (separate web and API projects)

For the split-project setup, use one web app and one API on separate addresses per audience:

| Address | Who | Shows |
|---|---|---|
| `armerd.com` (and `www`, which redirects here) | players | the marketplace and public landing page |
| `clubs.armerd.com` | club owners and front desk | the back office, POS, orders, club sign-in and sign-up |
| `admin.armerd.com` | the Armerd team | the admin (plus "view as club" for support) |
| `delivery.armerd.com` | delivery partners | the rider app, sign-in and sign-up |
| `api.armerd.com` | the apps | the API only |

How it works: the web app is built **once** and every address serves that same build. It looks at which address it is
opened on and shows only that portal's pages. Opening another portal's page (say `/admin` on `clubs.armerd.com`) sends the
browser to the right address. Each address keeps its **own browser storage**, so signing in on one never signs you in on
another, and a shared club tablet can't wander into the admin. Each address also gets its own tab title, app name and
home-screen icon when installed (Armerd, Armerd Club, Armerd Admin, Armerd Delivery). The club, admin and delivery addresses
send a "do not index" header so search engines skip them.

Set up the split-project domains:
1. **Web project (Vercel):** Settings → Domains: add `armerd.com`, `www.armerd.com` (redirect to the apex), `clubs.armerd.com`,
   `admin.armerd.com` and `delivery.armerd.com`, all on the **same** project. Build variable `VITE_API_URL=https://api.armerd.com`.
2. **API project:** add the domain `api.armerd.com`. Environment: `ROOT_DOMAIN=armerd.com` (this lets all five web addresses
   call the API; nothing else can) and `APP_URL=https://clubs.armerd.com` (supplier purchase-order links open there).
3. **DNS** (where armerd.com is registered or on Cloudflare): Vercel shows the exact records after you add each domain.
   Normally the apex gets an `A` record and each subdomain a `CNAME` to the address Vercel gives. If you use Cloudflare, set
   the records to "DNS only" (grey cloud) at first. HTTPS certificates are issued automatically.
4. Check each address: `clubs` shows the club page with Club sign in, `admin` goes to the team sign-in, `delivery` to the delivery
   partner sign-in, and `armerd.com` to the player page (or the "coming soon" page while the marketplace is closed).

Try the split on your own computer without any DNS: with the app running, open `http://clubs.localhost:4000`,
`http://admin.localhost:4000`, `http://delivery.localhost:4000` and `http://localhost:4000` (plain `localhost` shows everything).

**Admin security.** Armerd admins sign in with two steps: their password, then a 6-digit code from an authenticator app.
In production it is **required** (`ADMIN_MFA=required` is the default): a new admin is taken straight to Admin → Security to
scan a QR code and save their recovery codes, and can't use anything else until that's done. Each admin has 8 one-use
recovery codes. If someone loses their phone and their codes, another Super admin resets them from Users → Armerd team →
"Reset two-step"; it's logged. Five wrong codes lock sign-in for 15 minutes. Set `TOTP_KEY` (any long random string) in
production so the stored authenticator keys are encrypted with a key of their own, and don't change it afterwards or
admins have to re-enrol. Still worth adding: a network gate in front of `admin.armerd.com` (Cloudflare Access or an IP
allow-list). The admin can see every club's money.

## Production later (Docker on Render, or AWS Mumbai)

`render.yaml` creates a database and the app in Singapore in one go; `Dockerfile` runs anywhere. Set `JOBS=on`,
`STORAGE=s3`, `TRUST_PROXY=1` and keep `PAYMENTS=off` until a provider is connected (production refuses to start with
the mock). All variables are in `server/.env.example`.

## Backups

`scripts/backup.sh` (compressed dump, 14-day retention, optional copy to S3) and `scripts/restore.sh` (restores into
an empty database only). Also turn on the database provider's daily backups and point-in-time recovery, and rehearse a
restore before real clubs depend on this.

## Before phase 2 (opening to players)

- Payments: connect Razorpay (Route) and set `PAYMENTS` to the live mode. Card payment and home delivery then open.
- Email and SMS (SMS in India needs DLT registration, which takes time: start early), "forgot password".
- GST invoices, and the legal pages: terms, privacy policy, refund and return policy, seller and grievance-officer details.
- Switch the API to the long-running Docker setup so delivery grouping and rider timers run.
- Approve delivery partners and test a full order end to end.

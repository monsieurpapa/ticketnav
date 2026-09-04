# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**TicketNavigator** is a full-stack web application for booking ferry boat tickets across Lake Kivu (DRC). It is a monolith — the Express server serves both the API and the React frontend directly, with no build step.

## Growth / Customer Acquisition
Getting customers/GTM/launch questions → see the workspace-local `growth-playbook` skill (`.claude/skills/growth-playbook/SKILL.md`, referenced from the root `CLAUDE.md`).

## Commands

```bash
npm run dev   # Start with nodemon (auto-reload on change)
npm start     # Start production server
```

Server runs on port 3000 (configurable via `PORT` env var). There is no test framework configured.

To run with Docker:
```bash
docker-compose up   # Starts app + postgres:14-alpine
```

## Architecture

### Stack

- **Frontend**: React 18 loaded via CDN; JSX transpiled in the browser by Babel Standalone (no Vite/webpack/CRA)
- **Backend**: Express 5 + `pg` (connection pool, no ORM)
- **Auth**: JWT (`jsonwebtoken`) for API requests; `express-session` + Passport for Google OAuth state
- **File uploads**: Multer → local `uploads/` directory (5 MB limit, images only)
- **Email**: Nodemailer (Ethereal in dev, Gmail SMTP in prod)

### File layout

```
server.js        # All Express routes and middleware (~1 200 lines)
database.js      # DB schema DDL + all query functions (~420 lines)
auth.js          # JWT helpers, Passport config, middleware (~410 lines)
app.js           # Root React component + client-side router (~170 lines)
index.html       # HTML shell — loads React/Babel/Bootstrap via CDN
styles.css       # Custom CSS (nautical theme on top of Bootstrap 5)
utils/
  api.js         # Fetch-based API client (adds Authorization header)
  translations.js # i18n dictionary (en, fr, …)
  qrcode.js      # QR code generation utility
components/      # 15 React functional components (JSDoc-annotated)
uploads/         # User-uploaded ID photos (served as /uploads/*)
public/          # PWA manifest + service worker
```

### Database (PostgreSQL 14)

All schema DDL and queries live in `database.js`. Tables are auto-created on startup via `initializeDatabase()`.

Key tables and their roles:
- `users` — `role` enum: `user | admin | super_admin`; `status` enum: `pending | approved | rejected`; requires email verification + admin approval before login is allowed
- `companies` → `ships` → `schedules` — the supply side (ferry operators, vessels, timetables with per-class pricing)
- `routes` — `(from_location, to_location)` pairs with distance and estimated duration
- `bookings` — links a `user` to a `schedule`; holds `ticket_class`, `payment_status`, `qr_code` (UUID), `booking_reference`
- `announcements` — admin/super-admin broadcast messages

### Authentication flow

1. Register → email verification link sent → user clicks link → status = `pending` → admin approves → user can log in
2. Login returns a JWT (24 h default). The frontend stores it in `localStorage` and `api.js` attaches it as `Authorization: Bearer <token>` on every request.
3. `requireAuth` middleware in `auth.js` validates the token. `requireAdmin` and `requireSuperAdmin` check `req.user.role`.
4. Google OAuth uses `express-session` for the OAuth state handshake, then issues a JWT on callback.

### Booking flow (frontend)

`app.js` drives client-side navigation by passing a `currentPage` state and `navigate()` prop down through components:

```
Home → RouteSelection → ShipSelection → TicketBooking → Payment → QRTicket
```

Each step passes its selection as props to the next. No client-side router library is used.

### Frontend patterns

- Components are plain `.js` files with JSX — Babel Standalone compiles them in the browser via `<script type="text/babel">`.
- All API calls go through `utils/api.js` (`apiRequest(method, endpoint, data)`).
- Translations are looked up via `t(key)` from `utils/translations.js`. Language preference is stored in `localStorage`.
- Bootstrap 5 + Font Awesome 6 are loaded from CDN in `index.html`.

### Environment variables

Copy `.env.example` to `.env` and fill in real values.

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | PostgreSQL connection string. If the DB is hosted on Supabase, use the **connection pooler** string (Project Settings → Database → Connection string → Transaction/Session pooler), not the direct `db.<project>.supabase.co` one — the direct hostname is IPv6-only and unreachable from IPv4-only networks/Node setups. |
| `DB_SSL_ENABLED` | Set `true` in production |
| `JWT_SECRET` | Token signing secret |
| `SESSION_SECRET` | express-session secret |
| `PORT` | Default 3000 |
| `NODE_ENV` | `development` or `production` |
| `EMAIL_HOST/PORT/USER/PASS` | SMTP credentials |
| `GOOGLE_CLIENT_ID/SECRET` | Google OAuth app credentials |
| `BASE_URL` | Public URL (used in email links and OAuth callback) |
| `AIRTEL_CLIENT_ID/SECRET` | Airtel Money OpenAPI credentials (sandbox: sign up at developers.airtel.africa). Omit to keep payments simulated. |
| `AIRTEL_ENV` | `production` to use Airtel's live API; anything else (or unset) uses the UAT sandbox |
| `AIRTEL_COUNTRY` / `AIRTEL_CURRENCY` | ISO codes sent to Airtel; default to DRC's `CD`/`CDF` — unverified against a real account, confirm with Airtel's merchant docs |
| `SUPER_ADMIN_PASSWORD` | Optional. Sets the initial super admin's password on first boot against an empty database. If unset, one is generated and printed to the server log once — there is no hardcoded default. |

`JWT_SECRET`/`SESSION_SECRET` are required (the app refuses to boot without them) when `NODE_ENV=production`.

For `docker-compose up`, `.env` additionally needs `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` (consumed by the `db` service). The Docker seed creates a super admin at `superadmin@example.com` / `superadminpassword`.

### Payments

Only Airtel Money has a real integration (Collections/Request-to-Pay against Airtel's OpenAPI — see the comment block above the Airtel helpers in `server.js`). M-Pesa and Orange Money DRC both require in-person merchant onboarding with those providers before any API access exists, so they remain simulated (instant-approve) and are labeled "DEMO" in `Payment.js`. Airtel itself falls back to the same simulated behavior whenever `AIRTEL_CLIENT_ID`/`SECRET` aren't set.

### Legacy/unused files

`pyproject.toml`/`uv.lock` (a Twilio-dependent Python project) are leftover scaffolding, not wired into `server.js` or referenced anywhere in the active app.

### Roles

| Role | Access |
|------|--------|
| `user` | Book tickets, view own bookings |
| `admin` | Approve users, manage schedules |
| `super_admin` | Manage companies, ships, routes, announcements, all of admin |

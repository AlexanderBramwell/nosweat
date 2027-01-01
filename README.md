# No Sweat Fitness

A multi-tenant SaaS platform for gyms and fitness studios. Each gym gets a branded website with class booking, WOD programming, coach profiles, day passes, service booking, payments, and more — all under one roof.

![React](https://img.shields.io/badge/React-19.2.0-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript)
![Vite](https://img.shields.io/badge/Vite-7.2-646CFF?logo=vite)
![Stripe](https://img.shields.io/badge/Stripe-Payments-008CDD?logo=stripe)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%26%20DB-3ECF8E?logo=supabase)

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Quick Start](#quick-start)
- [Docker Setup](#docker-setup)
- [Project Structure](#project-structure)
- [Multi-Tenant Architecture](#multi-tenant-architecture)
- [Marketing Site (Platform)](#marketing-site-platform)
- [Git Workflow](#git-workflow)
- [Environment Variables](#environment-variables)
- [Payment Setup](#payment-setup)
- [Security Features](#security-features)
- [Design System](#design-system)
- [Database & Migrations](#database--migrations)
- [Deployment](#deployment)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)

---

## Architecture Overview

No Sweat Fitness operates as two applications in one:

1. **Marketing Site** (platform routes at `/`) — the public-facing SaaS website where gym owners discover the product, view features, sign up, and onboard.
2. **Tenant Sites** (gym routes at `/gym/:slug`) — each gym's branded website with scheduling, WODs, coach profiles, dashboards, and payments.

```
nosweat.fitness/              → Marketing site (PlatformHome, Guide, Login, Signup)
nosweat.fitness/guide         → Feature guide with SVG illustrations
nosweat.fitness/signup        → Gym owner registration
nosweat.fitness/onboarding    → Gym setup wizard

nosweat.fitness/gym/comet     → CrossFit Comet's branded site
nosweat.fitness/gym/comet/schedule    → Class schedule & booking
nosweat.fitness/gym/comet/coaches     → Coach profiles
nosweat.fitness/gym/comet/dashboard   → Member dashboard
```

---

## Features

### Platform Features (Marketing Site)
- **Homepage** — Hero with background imagery, feature grid, pricing, and how-it-works
- **Feature Guide** (`/guide`) — 12 detailed feature showcases with custom SVG illustrations, stock photo dividers, sticky section navigation, and final CTA
- **Authentication** — Sign up, log in, onboarding wizard for new gym owners
- **Geo-localised Pricing** — Automatically shows USD, GBP, or EUR based on user location

### Tenant Features (Per-Gym)
- **Class Booking** — Weekly timetable with capacity limits and one-tap booking
- **WOD Programming** — Daily workout builder with movement database, structured blocks
- **Coach Profiles** — Dedicated pages with bios, certifications, specialties, and bookable services
- **Day Passes** — Stripe-powered one-time purchases for drop-in visitors
- **Free Trials** — Card-authorised trial memberships with zero upfront charge
- **Service Booking** — PT, massage, nutrition — coach-managed availability with online payment
- **Member Dashboard** — Today's WOD, upcoming bookings, profile management
- **Member Management** — Admin panel with roles, invitations, and directory
- **Coach Analytics** — Muscle group tracking, volume analysis, programming balance
- **Custom Domains** - Gyms can use their own domain (e.g., www.mygym.com) as a paid feature with automatic DNS verification
- **Feature Toggles** - Gym owners enable/disable features from admin panel
- **Full Brand Customisation** - Logo, colours, fonts, and theme per tenant

### Technical Features
- **Multi-tenant routing** - Path-based (`/gym/:slug`) and custom domain (hostname-based) with per-tenant theming via CSS custom properties
- **Supabase Auth** — Email verification, password recovery, session management
- **Stripe Payments** — PaymentIntents (day passes) and SetupIntents (trials)
- **Row-Level Security** — Tenant data isolation at the database level
- **SCSS Modules** — Scoped styles with design tokens
- **Docker Compose** — Frontend + backend development with hot reload
- **Responsive Design** — Mobile-first with `clamp()` typography and grid breakpoints

---

## Tech Stack

| Category | Technology |
|----------|------------|
| **Frontend** | React 19, TypeScript 5.9, Vite 7 |
| **Styling** | SCSS Modules, CSS Custom Properties |
| **Routing** | React Router DOM 7 |
| **Authentication** | Supabase Auth |
| **Database** | Supabase (PostgreSQL) with RLS |
| **Payments** | Stripe (PaymentIntents & SetupIntents) |
| **Containerisation** | Docker Compose (dev + prod) |
| **Deployment** | Vercel (frontend + serverless functions) |

---

## Quick Start

### Prerequisites

- Docker Desktop (recommended) — or Node.js 20+
- Supabase account with project configured
- Stripe account (test mode for development)

### Installation

```bash
# Clone the repository
git clone https://github.com/alex-bramwell/nosweat.git
cd nosweat

# Copy environment variables
cp .env.example .env.local
# Edit .env.local with the placeholders in .env.example.
# That file lists every variable the app and api/ read, including
# RESEND_API_KEY and CRON_SECRET. Never commit real keys.

# Start with Docker (recommended — no local npm needed)
./scripts/dev.sh

# Or use Docker Compose directly
docker compose up --build
```

### Development Servers

| Service | URL | Description |
|---------|-----|-------------|
| Frontend | http://localhost:5173 | Vite dev server with HMR |
| Backend | http://localhost:3001 | Express API server |

### Available Scripts

```bash
# Docker (recommended)
./scripts/dev.sh       # Start development environment
./scripts/prod.sh      # Start production build
./scripts/down.sh      # Stop all services

# npm (if running without Docker)
npm run dev            # Vite dev server
npm run build          # Production build (TypeScript + Vite)
npm run preview        # Preview production build
npm run lint           # ESLint checks

# Storybook (component library)
npm run storybook        # Storybook dev server on :6006
npm run build-storybook  # Static build (storybook-static/)

# Database
npm run db:run-sql     # Run SQL files against database
npm run db:pull        # Copy prod data + storage into local
npm run db:push-data   # Push local data up to prod (gated, backs up first)
```

---

## Docker Setup

### Development Mode

```bash
# Start with hot reloading
docker compose up --build

# View logs
docker compose logs -f frontend
docker compose logs -f backend

# Stop
docker compose down
```

### Production Mode

```bash
# Load the public VITE_ values, then build and start the containers.
set -a && source .env.local && set +a
./scripts/prod.sh
# Frontend: http://localhost:8080 (nginx)
# Backend: http://localhost:3001 (Express)
```

Production Compose reads server secrets from `.env.local`. Nginx serves the built frontend and proxies `/api` to the backend container, so the browser can keep calling `/api` on the same origin.

### Docker Architecture

| Service | Container | Port | Description |
|---------|-----------|------|-------------|
| Frontend | `gymnosweatfitness-frontend-1` | 5173 | Vite dev server, proxies API to backend |
| Backend | `gymnosweatfitness-backend-1` | 3001 | Express API: payments, webhooks |

Both services mount the project directory for live reloading. Node modules live in an anonymous Docker volume.

> **Adding a dependency**: because `node_modules` is an anonymous volume that persists across rebuilds and shadows the image's copy, a plain `--build` won't pick up newly added packages. After changing `package.json`, run:
> ```bash
> docker compose up -d --build --renew-anon-volumes
> ```

---

## Project Structure

```
nosweat/
├── api/                              # One Vercel catch-all function (production)
│   ├── lib/                         # Shared API utilities
│   │   ├── supabase.ts              # Singleton Supabase service client
│   │   └── auth.ts                  # verifyAuth() + assertMethod() helpers
│   ├── domains/                     # Custom domain management (add, verify, remove, resolve)
│   ├── connect/                     # Stripe Connect account management
│   ├── payments/
│   ├── subscriptions/
│   └── webhooks/
├── server/                           # Express API server (local development)
├── public/                           # Static assets
├── scripts/                          # Shell scripts (dev.sh, prod.sh, down.sh)
├── supabase/
│   └── migrations/                   # Numbered SQL migration files (000-079)
├── src/
│   ├── components/
│   │   ├── common/                   # Reusable UI components
│   │   │   ├── AnimatedSection/      # Scroll-triggered animations
│   │   │   ├── Button/              # Button with variants
│   │   │   ├── Card/               # Content containers
│   │   │   ├── Container/          # Max-width wrapper
│   │   │   ├── DurationInput/      # Time duration input
│   │   │   ├── FeatureGate/        # Conditional feature rendering
│   │   │   ├── GlassCard/          # Glassmorphism card
│   │   │   ├── GlassDivider/       # Glass-style divider
│   │   │   ├── GradientText/       # Gradient text effect
│   │   │   ├── StatusBadge/       # Pill badge (default/warning/success/error)
│   │   │   ├── DetailGrid/        # Label/value pairs with status coloring
│   │   │   ├── SelectableCard/    # Clickable option card (icon, title, desc)
│   │   │   ├── InfoBox/           # Styled instruction/tip block
│   │   │   ├── Icons/              # SVG icon components
│   │   │   ├── illustrations/      # 12 SVG feature illustrations
│   │   │   ├── Logo.tsx            # NSF logo component
│   │   │   ├── FeatureIcon.tsx     # Feature icon mapper
│   │   │   ├── Modal/             # Dialog component
│   │   │   ├── NumberInput/       # Numeric input
│   │   │   ├── Section/          # Page section wrapper
│   │   │   ├── Select/           # Dropdown select
│   │   │   └── StatCard/         # Statistics card
│   │   ├── guide/                   # Guide page components
│   │   │   ├── guideData.ts        # Section/feature data (12 features, 4 groups)
│   │   │   └── GuideIllustrations.tsx  # SVG illustration barrel
│   │   ├── sections/                # Tenant page sections (Hero, Programs, WOD, etc.)
│   │   ├── AuthModal/              # Authentication modal
│   │   ├── DayPassModal/           # Day pass payment flow
│   │   ├── ProfileSettings/        # User profile management
│   │   ├── SessionWarning/         # Session timeout warning
│   │   ├── Layout.tsx              # Tenant layout wrapper
│   │   ├── ProtectedRoute.tsx      # Auth route guard
│   │   └── ScrollToHash.tsx        # Hash navigation
│   ├── config/
│   │   └── features.ts            # Feature definitions (9 toggleable features)
│   ├── contexts/
│   │   ├── AuthContext.tsx         # Authentication state
│   │   ├── TenantContext.tsx       # Tenant/gym state
│   │   └── RegistrationContext.tsx # User intent tracking
│   ├── hooks/
│   │   ├── useDomainResolution.ts # Custom domain hostname resolution
│   │   ├── useMessage.ts         # Success/error toast state with auto-dismiss
│   │   ├── usePermissions.ts      # Role-based permissions
│   │   ├── useSessionTimeout.ts   # Session management
│   │   └── useTenantTheme.ts      # Per-tenant CSS theming
│   ├── lib/
│   │   ├── auth.ts               # getAccessToken() + authFetch() utilities
│   │   ├── stripe.ts             # Stripe client config
│   │   └── supabase.ts           # Supabase client config
│   ├── pages/
│   │   ├── platform/              # Marketing site pages
│   │   │   ├── PlatformLayout.tsx # Navbar + footer wrapper
│   │   │   ├── PlatformHome.tsx   # Homepage with hero, features, pricing
│   │   │   ├── Guide.tsx          # Feature guide (12 sections + illustrations)
│   │   │   ├── Guide.module.scss  # Guide page styles
│   │   │   ├── PlatformLogin.tsx  # Login page
│   │   │   ├── PlatformSignup.tsx # Signup page
│   │   │   └── Onboarding.tsx     # Gym setup wizard
│   │   ├── Home.tsx               # Tenant homepage
│   │   ├── Schedule.tsx           # Class schedule & booking
│   │   ├── Coaches.tsx            # Coach profiles
│   │   ├── About.tsx              # Gym about page
│   │   ├── Dashboard.tsx          # Member dashboard
│   │   ├── CoachDashboard.tsx     # Coach admin dashboard
│   │   ├── GymAdmin.tsx           # Gym owner admin panel
│   │   └── GymNotFound.tsx        # 404 for invalid gym slugs
│   ├── styles/
│   │   ├── _variables.scss        # Design tokens
│   │   ├── _mixins.scss           # SCSS mixins
│   │   ├── _animations.scss       # Shared animations
│   │   └── globals.scss           # Global styles
│   ├── types/                     # TypeScript type definitions
│   ├── utils/
│   │   ├── pricing.ts            # Geo-localised pricing
│   │   ├── payment.ts            # Payment helpers
│   │   └── security.ts           # Security utilities
│   ├── App.tsx                    # Root component (routing)
│   └── main.tsx                   # Application entry point
├── docker-compose.yml             # Development orchestration
├── docker-compose.prod.yml        # Production orchestration
├── Dockerfile                     # Multi-stage: dev / build / web / api targets
├── vercel.json                    # Vercel deployment config
└── package.json                   # Dependencies and scripts
```

### Why Two API Folders?

- **`/api`** - One Vercel function (`api/index.ts`) for production. Nested `/api` paths are rewritten to it. Handlers live in `api/_lib/handlers` so Hobby stays within 12 functions.
- **`/server`** - Express server for local Docker development (same endpoints, better DX)

### Shared Utilities

**Backend (`api/_lib/`)**

All API endpoints import from shared utilities rather than duplicating boilerplate:

```typescript
import { supabase } from '../../supabase';        // Singleton Supabase service client
import { verifyAuth, assertMethod } from '../../auth';  // Auth + method guards

export default async function handler(req, res) {
  if (!assertMethod(req, res, 'POST')) return;       // 405 if wrong method
  const user = await verifyAuth(req, res);           // 401 if not authenticated
  if (!user) return;
  // ... business logic using user.id and supabase
}
```

**Frontend (`src/lib/auth.ts`)**

Components use `authFetch()` instead of manually constructing fetch calls with auth headers:

```typescript
import { authFetch } from '../../lib/auth';

// Before (repeated in every component):
const token = await getAccessToken();
const res = await fetch('/api/endpoint', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  body: JSON.stringify({ gymId }),
});
const data = await res.json();
if (!res.ok) throw new Error(data.error);

// After (one line):
const data = await authFetch('/api/endpoint', { gymId });
```

**Hooks (`src/hooks/useMessage.ts`)**

Replaces the repeated message/toast pattern across admin components:

```typescript
const { message, showSuccess, showError } = useMessage();
// Auto-dismisses after 5 seconds, handles timeout cleanup
```

---

## Multi-Tenant Architecture

### How It Works

Each gym is a tenant identified by a URL slug. The `TenantContext` loads gym data from Supabase and applies per-tenant theming.

```
/gym/:slug → TenantProvider loads gym → AuthProvider → GymShell renders tenant routes
```

### Tenant Theming

Each gym customises colours, fonts, logo, and theme (light/dark). The `useTenantTheme` hook applies these as CSS custom properties:

```css
--color-accent: #ff4f1f;      /* Gym's primary colour */
--font-header: 'Poppins';     /* Gym's header font */
--font-body: 'Open Sans';     /* Gym's body font */
```

Google Fonts are loaded dynamically based on the gym's font selections.

### Feature Toggles

All 9 features are available to every gym. Owners toggle them on/off from the admin panel. The `FeatureGate` component conditionally renders routes and UI based on enabled features.

### Database Isolation

Row-Level Security (RLS) policies ensure tenants can only access their own data. The `gym_id` column on all tenant tables is used for isolation.

---

## Marketing Site (Platform)

### Pages

| Route | Component | Description |
|-------|-----------|-------------|
| `/` | `PlatformHome` | Hero with gym photo, feature grid, pricing, how-it-works |
| `/guide` | `Guide` | 12-feature showcase with SVG illustrations and photo dividers |
| `/login` | `PlatformLogin` | Gym owner login |
| `/signup` | `PlatformSignup` | Gym owner registration |
| `/onboarding` | `Onboarding` | Multi-step gym setup wizard |

### Guide Page Architecture

The guide page (`/guide`) is built from data-driven components:

- **`guideData.ts`** — Defines 4 section groups with 12 features (titles, descriptions, bullets, illustration keys)
- **`GuideIllustrations.tsx`** — Maps 12 custom inline SVG illustrations (UI mockups built with geometric shapes and platform design tokens)
- **`Guide.module.scss`** — Full page styles: hero, sticky nav, feature rows, photo dividers, CTA
- **`Guide.tsx`** — Assembles everything with IntersectionObserver for active section highlighting

### Design Approach

- Dark glass aesthetic (`#0a0a0f` base, glass blur effects, subtle borders)
- Unsplash stock photography with gradient overlays for hero, dividers, and CTA
- Custom SVG illustrations (no emoji) depicting UI mockups of each feature
- Responsive: `clamp()` typography, grid collapse at 768px, mobile-first

---

## Git Workflow

This project follows **GitFlow** with conventional commits.

> **Local-first, ship on request.** Day to day, work happens **locally**: make the change on a branch, verify it locally (`npm run lint`, `npm run build`, and exercise the affected pages), and iterate. **Do not push, open PRs, or merge to `develop`/`main` until you explicitly want to go live** - merging to `main` deploys to production. Local commits are fine for checkpointing; the push -> PR -> merge promotion below is the "go live" step, run deliberately rather than on every change.

### Branch Structure

```
main           ← Production-ready code (tagged releases)
  └── develop  ← Integration branch
        └── feature/*  ← Feature development
```

### Daily Workflow

Work happens on `feature/*` branches and reaches `develop`/`main` **only via pull request** — never merge straight to `develop` or `main`. Every PR is gated by CI (lint + build + anti-debt guardrails) and a Vercel preview, and the change is verified on that preview before promotion.

```bash
# 1. Start from develop
git checkout develop && git pull origin develop

# 2. Create a feature branch (kebab-case)
git checkout -b feature/your-feature

# 3. Commit with conventional commits
git add <files> && git commit -m "feat(scope): description"

# 4. Push and open a PR INTO develop
git push -u origin feature/your-feature
gh pr create --base develop --head feature/your-feature
```

Opening the PR runs CI and builds a **Vercel preview**. Verify the change on the preview, then promote to production (`develop → main`). The full step-by-step — including the local checks to run *before* opening the PR and how to verify the preview — is in **[Deployment → Shipping process](#deployment)**. Promotion uses explicit merge commits:

```bash
# Promote (after the PR is verified)
git checkout main && git merge --no-ff develop && git push origin main   # deploys prod + applies migrations
git checkout develop && git merge main && git push origin develop        # keep develop in sync
```

### Commit Convention

```
feat(guide): add feature guide with SVG illustrations
fix(auth): resolve session timeout on password recovery
docs(readme): update project documentation
chore(deps): upgrade vite to 7.2
```

---

## Environment Variables

Copy `.env.example` to `.env.local`. Every name below is read by the app, `api/`, or the local Express server. Use placeholders only. Never commit a real key.

### Browser

| Variable | What it is for |
|----------|----------------|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser Supabase key. Preferred over the legacy anon key |
| `VITE_SUPABASE_ANON_KEY` | Legacy browser key. The local CLI may still print this name |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Stripe publishable key. Test mode only |
| `VITE_API_URL` | Browser API base. Leave empty on Vercel. Use `http://localhost:3001` for the local Express server |
| `VITE_SENTRY_DSN` | Optional browser error tracking |
| `VITE_ENABLE_DEV_LOGINS` | Shows the preview-only Sign in as panel. A production build fails if this is set |
| `VITE_DEV_LOGIN_*_EMAIL` / `VITE_DEV_LOGIN_*_PASSWORD` | Preview sign-in for owner, coach, staff and member. Must match the role seed |

### Server

| Variable | What it is for |
|----------|----------------|
| `SUPABASE_SECRET_KEY` | API secret key. Never expose this in a `VITE_` variable |
| `SUPABASE_SERVICE_KEY` | Legacy service-role key. Used when the secret key is unset |
| `STRIPE_SECRET_KEY` | Stripe secret key. Test mode only |
| `STRIPE_WEBHOOK_SECRET` | Verifies Stripe webhook signatures |
| `RESEND_API_KEY` | Sends the marketing contact form. Auth mail does not use this key |
| `CRON_SECRET` | Bearer token for `/api/cron/expire-trials` and `/api/cron/purge-retention`. Each job refuses to run when this is unset |
| `VERCEL_API_TOKEN` | Vercel API token for custom-domain add, verify and remove |
| `VERCEL_PROJECT_ID` | Vercel project id used with that token |
| `SENTRY_DSN` | Optional server error tracking |
| `VITE_APP_URL` | Frontend origin allowed by the local Express server |
| `VITE_PROXY_TARGET` | Where Vite sends `/api` in local development |
| `API_PORT` | Local Express listen port. Defaults to `3001` |

`VERCEL_ENV` and `NODE_ENV` are set by Vercel or the local process. They are not copied from `.env.example`.

### Vercel Production

Set these in Vercel Dashboard > Project Settings > Environment Variables:

| Variable | Scope |
|----------|-------|
| `VITE_SUPABASE_URL` | All |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | All |
| `VITE_SUPABASE_ANON_KEY` | All, only if the publishable key is unset |
| `VITE_STRIPE_PUBLISHABLE_KEY` | All |
| `VITE_SENTRY_DSN` | All, optional |
| `SUPABASE_SECRET_KEY` | Server only |
| `SUPABASE_SERVICE_KEY` | Server only, only if the secret key is unset |
| `STRIPE_SECRET_KEY` | Server only |
| `STRIPE_WEBHOOK_SECRET` | Server only |
| `RESEND_API_KEY` | Server only |
| `CRON_SECRET` | Server only |
| `VERCEL_API_TOKEN` | Server only |
| `VERCEL_PROJECT_ID` | Server only |
| `SENTRY_DSN` | Server only, optional |

### Preview sign-in

The login page can show a "Sign in as" panel for the seeded roles: owner, coach, staff and member. Set `VITE_ENABLE_DEV_LOGINS` for development or a Vercel Preview only. Do not set it for production. A production build fails if it is set, and the panel is left out of the production bundle.

Each button uses a pair of variables that must match the role seed, and that must not be committed:

| Role | Email | Password |
| --- | --- | --- |
| Owner | `VITE_DEV_LOGIN_OWNER_EMAIL` | `VITE_DEV_LOGIN_OWNER_PASSWORD` |
| Coach | `VITE_DEV_LOGIN_COACH_EMAIL` | `VITE_DEV_LOGIN_COACH_PASSWORD` |
| Staff | `VITE_DEV_LOGIN_STAFF_EMAIL` | `VITE_DEV_LOGIN_STAFF_PASSWORD` |
| Member | `VITE_DEV_LOGIN_MEMBER_EMAIL` | `VITE_DEV_LOGIN_MEMBER_PASSWORD` |

Owner opens the platform dashboard. Coach opens the coach view on the `role-demo` gym. Staff and member open that gym's dashboard. Signing in for real needs a staging database, which is not set up yet.

---

## Payment Setup

### Stripe Integration

Day passes use `PaymentIntent` (immediate charge). Free trials use `SetupIntent` (card authorisation, no charge).

### Test Cards

| Scenario | Card Number |
|----------|-------------|
| Success | `4242 4242 4242 4242` |
| Decline | `4000 0000 0000 0002` |
| Requires Auth | `4000 0027 6000 3184` |

### Webhook Setup

```bash
# Local testing with Stripe CLI
stripe listen --forward-to localhost:3001/api/webhooks/stripe
```

Production webhook endpoint: `https://yourdomain.com/api/webhooks/stripe`

Events: `payment_intent.succeeded`, `payment_intent.payment_failed`, `setup_intent.succeeded`, `setup_intent.setup_failed`

---

## Security Features

- **Password Policy** — 12+ characters, uppercase, lowercase, number, special character
- **HIBP Integration** — Checks passwords against 600M+ known breaches
- **Rate Limiting** — 5 failed login attempts triggers 5-minute lockout
- **Honeypot Fields** — Invisible bot trap (active in production only)
- **Session Timeout** — 30-minute inactivity with 5-minute warning
- **Input Sanitisation** — XSS prevention, SQL injection detection
- **Row-Level Security** — Tenant data isolation at database level
- **Security Headers** — HSTS, CSP, X-Frame-Options, nosniff, Referrer-Policy (see below)
- **API Rate Limiting** — Postgres-backed throttle on payment + contact endpoints (see below)

---

## Production Hardening & Observability

### Security headers
`vercel.json` sends HSTS, X-Content-Type-Options, X-Frame-Options (SAMEORIGIN), Referrer-Policy, Permissions-Policy and a Content-Security-Policy on every response. The CSP allowlists the app's third parties (Stripe, Supabase, Google Fonts); `script`/`style` still allow `'unsafe-inline'` for the Vite bundle and runtime theme injection - tighten to nonces later if desired.

### API rate limiting
Abuse-prone endpoints are throttled by a Postgres-backed sliding-window limiter (`api/_lib/rateLimit.ts` + migration `080_rate_limits.sql`, no external service):
- payment-intent / setup-intent / service-payment: **10 requests/min per user**
- contact form: **5 requests / 10 min per IP**

Returns `429` when exceeded; fails open if the limiter itself errors.

### Health checks
- `GET /api/health` — liveness (200 if the function runs)
- `GET /api/health?deep=1` — readiness (also checks Supabase; `503` if down)

Point an uptime monitor at the `?deep=1` URL.

### Error tracking (Sentry)
Optional, off by default. Set `VITE_SENTRY_DSN` (frontend) and `SENTRY_DSN` (backend) to enable - the SDK is a no-op without them. Frontend uses `@sentry/react` (init + ErrorBoundary in `src/main.tsx`); backend uses `@sentry/node` via `api/_lib/sentry.ts` `captureError()`, wired into the payment and Stripe-webhook handlers. Free hosted tier at sentry.io, or self-host GlitchTip (same SDK). **New API handlers should call `captureError(err, { endpoint })` in their catch block.**

### Backups & recovery
- **Schema**: every change is a migration in `supabase/migrations/`, auto-applied on merge to `main`.
- **Data**: Supabase managed backups (confirm PITR is enabled for your plan). `npm run db:push-data` also writes a timestamped prod backup to `backups/` before any write.
- **Restore (prod)**: from a backup file via the local DB container's psql:
  `docker exec -i supabase_db_nosweat psql "<prod-pooler-connection-string>" < backups/<file>.sql`
  or restore from the Supabase dashboard (Database → Backups). Test a restore periodically.

---

## Design System

### Platform Design Tokens (Marketing Site)

```scss
// Backgrounds
$platform-bg: #0a0a0f;
$platform-bg-light: #12121a;
$platform-surface: #1a1a2e;

// Accent
$platform-accent: #2563eb;       // Blue
$platform-secondary: #7c3aed;    // Purple

// Text
$platform-text: #f0f0f5;
$platform-text-muted: #8b8b9e;

// Glass effects
$platform-glass-bg: rgba(255, 255, 255, 0.04);
$platform-border: rgba(255, 255, 255, 0.08);
```

### Tenant Design Tokens (Per-Gym)

Each tenant overrides colours and fonts via CSS custom properties loaded from the database. Available fonts: Inter, Poppins, Open Sans, Roboto, Oswald, Montserrat, Lato, Raleway, Playfair Display.

---

## Database & Migrations

### Migration Files

Numbered migration files in `supabase/migrations/` covering:
- Base tables (profiles, bookings, payments, stripe customers, workouts, movements)
- Multi-tenancy (gyms, feature toggles, tenant-scoped RLS policies)
- Seed data (CrossFit Comet demo gym)

### Running Migrations

```bash
# Via the SQL runner script (inside Docker)
npm run db:run-sql path/to/migration.sql

# Via Supabase CLI
npx supabase db push
```

### Automated Deployments

Migrations in `supabase/migrations/` are automatically applied via GitHub Actions when pushed to `main`.

### Syncing Data (local <-> prod)

Migrations carry *schema*; these scripts carry *data*, so local dev can mirror production.

```bash
# Pull prod data + storage DOWN into your local DB (safe - only local is written).
# Replaces local data with prod's. Add --no-auth / --no-storage / --no-reset to scope.
npm run db:pull

# Push local data UP to prod (DESTRUCTIVE). Requires typing PROD to confirm and
# auto-writes a full prod backup to backups/ first. Pushes public app tables only;
# auth users and storage are never pushed.
npm run db:push-data
```

Both read prod credentials from `.env.local`: `SUPABASE_DB_PASSWORD` (prod database
password) and, for storage, `SUPABASE_PROD_SERVICE_KEY`. The prod project ref is read
from `supabase/.temp/project-ref` (or `SUPABASE_PROD_PROJECT_REF`). All dump/restore runs
through the local Supabase DB container's `pg_dump`/`psql`, so no host Postgres tools are
needed. The local Supabase stack must be running (`npm run db:start`).

---

## Deployment

Every change follows the same path: **`feature/*` → PR into `develop` → verify on the Vercel preview → merge `develop` → `main` (prod)**. Production is auto-deployed by Vercel on push to `main`, and the Supabase migrations Action auto-applies pending migrations.

### Shipping process (follow every time)

1. **Verify locally first** — exhaust everything that can be checked before review:
   - `npm run lint` (must be **0 errors**) and `npm run build` (must pass)
   - `docker compose up -d` and smoke-test affected endpoints (e.g. `curl -s 'localhost:3001/api/health?deep=1'`; hit each changed `/api/*` route and confirm the expected status codes)
   - DB changes: apply locally with `npx supabase migration up` and confirm
2. **Open a PR into `develop`**: `gh pr create --base develop --head <branch>`. This runs CI (lint + build + anti-debt guardrails) and builds a **Vercel preview deployment**.
3. **Verify on the preview** what can't be tested locally — load a gym site with DevTools open and watch for CSP errors, run a Stripe **test-mode** checkout end to end, and check fonts/images/auth. Fix forward on the same branch if anything breaks (no prod impact).
4. **Promote to production** once green — explicit merge commits per the git flow:

```bash
# feature -> develop
git checkout develop && git merge --no-ff feature/<name> && git push origin develop
# develop -> main (deploys prod + applies migrations)
git checkout main && git merge --no-ff develop && git push origin main
git checkout develop && git merge main && git push origin develop   # keep develop in sync
```

### What Happens on Push to Main

| Step | Service | Action |
|------|---------|--------|
| 1 | Vercel | Automatically deploys frontend + serverless functions |
| 2 | GitHub Actions | Automatically runs Supabase migrations |

### Manual Build

```bash
npm run build    # TypeScript check + Vite production build
npm run preview  # Preview locally
```

---

## Testing

### Test account (local only)

`supabase/seed.sql` creates `test@nosweattest.com` with password `testtest123` when you reset a local database. That file is not applied when migrations are pushed, and no migration creates the account. The `/test-reset` page is omitted from production builds; it is only registered while running the dev server.

### Role seed

The app has four profile roles: `member`, `staff`, `coach` and `admin`. There is no separate owner role and no platform super-admin. The owner of a gym is the admin whose id is `gyms.owner_id`.

`npm run db:seed-roles` creates a demo gym with slug `role-demo` and one account for each role. The owner account is the admin who owns that gym. The same run also writes a weekly class timetable, one Unlimited membership plan, and an active trial for the member account, so that member can book and cancel. The seed is safe to re-run. Emails and passwords are read from the environment and are never committed:

| Variable | Account |
| --- | --- |
| `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` | Owner (admin, owns `role-demo`) |
| `SEED_COACH_EMAIL` / `SEED_COACH_PASSWORD` | Coach |
| `SEED_STAFF_EMAIL` / `SEED_STAFF_PASSWORD` | Staff |
| `SEED_MEMBER_EMAIL` / `SEED_MEMBER_PASSWORD` | Member |

The script also needs `DATABASE_URL` and `NOSWEAT_SEED_TARGET`:

- `local` only connects when the host is localhost, `127.0.0.1`, `::1` or `host.docker.internal`.
- `staging` only connects when the URL matches `NOSWEAT_STAGING_PROJECT_REF` and that ref is different from `SUPABASE_PROD_PROJECT_REF`.

Any other target, including production, is refused before a connection is opened. CI generates throwaway credentials and runs the seed against disposable Postgres (`scripts/run-role-seed-tests.sh`). Signing in with these accounts through the app needs a staging database, which is not set up yet.

### Checklist

- [ ] Marketing site: homepage, guide page, login, signup load correctly
- [ ] Tenant site: `/gym/comet` loads with correct branding
- [ ] Navigation: all links and routing work
- [ ] Auth: sign up, log in, password recovery
- [ ] Payments: day pass and trial flows complete
- [ ] Scheduling: classes display, booking works
- [ ] Responsive: test at 768px and 480px breakpoints
- [ ] Feature toggles: disabled features show fallback UI

```bash
# Type check
npx tsc --noEmit

# Lint
npm run lint

# Build verification
npm run build
```

---

## Troubleshooting

**Gym Not Found (404 on `/gym/:slug`)**
- Verify the gym exists in the `gyms` table with `status = 'active'`
- Check Supabase URL and anon key in `.env.local`

**SCSS compilation errors**
- Use `rgba($color-variable, alpha)` not `rgba($rgb-tuple, alpha)` for Sass variables
- Restart the Docker container to clear Vite cache: `docker restart gymnosweatfitness-frontend-1`

**Payment Intent not creating**
- Check Stripe keys in `.env.local`
- Verify backend is running on port 3001

**Auth not working**
- Verify Supabase URL and anon key match the correct project
- Check email confirmation settings in Supabase dashboard

---

## License

This project is private and proprietary. All rights reserved.

---

<div align="center">
  <p>Built by the No Sweat Fitness team</p>
  <p>
    <a href="https://react.dev">React</a> &middot;
    <a href="https://vite.dev">Vite</a> &middot;
    <a href="https://supabase.com">Supabase</a> &middot;
    <a href="https://stripe.com">Stripe</a>
  </p>
</div>

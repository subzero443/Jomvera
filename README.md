# Jomvera

**Africa's verified AI scholarship & early-career pipeline — zero fake links, zero radio silence.**

Jomvera helps students discover independently verified scholarships and early-career opportunities (matched by CGPA, WAEC/SS3, and IELTS/TOEFL/Duolingo/MOI), prepare stronger applications with Jomvera AI (SOP Grader, A4 PDF/DOCX exports, checkbox quizzes & comparison tables), and track **live provider status updates** (`Submitted → Shortlisted / Interview → Awarded / Not Selected`) powered by our Verified Partner Portal (`/partners/portal`). Monetized on the B2B side via `/partners` and self-serve `/business` ads.

Built with [Next.js](https://nextjs.org), React 19, TypeScript, Tailwind CSS, and Supabase.

---

## Setup & Getting Started (Windows PowerShell)

Follow these steps in your PowerShell terminal to create/setup the project folder on your Desktop and start the development server.

### 1. Open PowerShell and Navigate to Desktop

Open your PowerShell terminal and run:

```powershell
cd $HOME\Desktop
```

---

### 2. Create the Project Folder

#### Option A: If starting a fresh Next.js project from scratch
Run either command below to generate the project folder directly on your Desktop:

```powershell
# Using pnpm (recommended)
pnpm create next-app Jomvera

# Or using npx
npx create-next-app@latest Jomvera
```

#### Option B: If cloning an existing repository
```powershell
git clone <repository-url> Jomvera
```

#### Option C: Create folder manually and initialize
```powershell
mkdir Jomvera
cd Jomvera
```

---

### 3. Navigate into the Project Folder

```powershell
cd Jomvera
```

---

### 4. Set Up Environment Variables

Copy the example environment configuration to `.env.local`:

```powershell
Copy-Item .env.example .env.local
```

---

### 5. Install Dependencies

Install all base project dependencies:

```powershell
pnpm install
# or
npm install
```

#### Install the UI and Development Packages
Once the Next.js project is created, run:

```powershell
pnpm add lucide-react
pnpm add motion
pnpm add @tanstack/react-query
pnpm add zod react-hook-form @hookform/resolvers
pnpm add date-fns
pnpm add recharts
pnpm add clsx tailwind-merge
```

> **Tip:** You can also install all of them in a single command:
> ```powershell
> pnpm add lucide-react motion @tanstack/react-query zod react-hook-form @hookform/resolvers date-fns recharts clsx tailwind-merge
> ```

#### Initialize shadcn/ui

Initialize shadcn/ui in the project:

```powershell
pnpm dlx shadcn@latest init
```

Then add components as required:

```powershell
pnpm dlx shadcn@latest add button card input
pnpm dlx shadcn@latest add dialog dropdown-menu
pnpm dlx shadcn@latest add select tabs table
pnpm dlx shadcn@latest add sidebar sheet
pnpm dlx shadcn@latest add form badge avatar
```

#### Install Supabase Packages
Install Supabase for client and server-side authentication, database, and storage:

```powershell
pnpm add @supabase/supabase-js @supabase/ssr
# or
npm install @supabase/supabase-js @supabase/ssr
```

---

### 6. Start the Development Server

Start the local Next.js dev server:

```powershell
pnpm dev
# or
npm run dev
```

Once started, open your web browser and visit:
👉 **[http://localhost:3000](http://localhost:3000)**

The page auto-updates as you edit `app/page.tsx`.

---

## Project Structure Overview

```text
Jomvera/
├── app/
│   ├── favicon.ico
│   ├── globals.css      # Tailwind CSS v4 styling
│   ├── layout.tsx       # Root layout & Geist font configuration
│   └── page.tsx         # Main page component
├── public/              # Static assets (SVGs, icons)
├── .env.example         # Environment variables template
├── .env.local           # Local private environment variables
├── package.json
└── tsconfig.json
```

---

## Available Scripts (PowerShell)

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Starts the development server at `http://localhost:3000` |
| `pnpm build` | Compiles and builds the production application |
| `pnpm start` | Runs the compiled production build |
| `pnpm lint` | Runs ESLint to check for code quality and errors |
| `pnpm run db:push` | Automatically pushes `supabase/schema.sql` to your remote Supabase database |

---

## Admin Console

- Local development: `http://localhost:3000/auth/admin-room`
- Deployed site: `https://<your-domain>/auth/admin-room`

The admin console requires an active superadmin account. The legacy `/admin`
path redirects to `/auth/admin-room`.

## Account URLs and Registration

- Sign-up: `/register` (email-only registration with Full Name, Email Address, Campus, and Password)
- Sign-in: `/login`
- Username-specific sign-in: `/login/auth-users/<username>`
- Profile: `/<username>/profile`
- Subscriptions & Sponsored Ads pricing: `/subscriptions`
- Email template preview: `/auth/email-templates`
- Ambassador Application Form (public): https://jomvera.vercel.app/ambassadors
- Admin Room — Ambassadors Tab: https://jomvera.vercel.app/auth/admin-room/ambassadors
- B2B Partners & Corporate Campaign Bundles (public): https://jomvera.vercel.app/partners
- **Partner Portal — Post Verified Scholarships, Grants & Opportunities:**
  - Deployed: https://jomvera.vercel.app/partners/portal
  - Local: `http://localhost:3000/partners/portal`
- Admin Room — Partner Inquiries Tab: https://jomvera.vercel.app/auth/admin-room/partners
- Admin Room — Scholarships & Partner Review Queue: https://jomvera.vercel.app/auth/admin-room/scholarships

New members sign up with their email, full name, campus (e.g. FUTA, UNILAG, FUOYE), and password, and automatically receive a unique `@handle` for their scoped account URLs. Superadmin access is restricted to administrators. Run `pnpm run db:push` to sync `supabase/schema.sql`. Branded Jomvera Supabase Auth email templates live in `supabase/templates/*.html`, are wired in `supabase/config.toml`, and can be synced via `pnpm run auth:emails:push` (see [Jomvera Authentication Email System](#jomvera-authentication-email-system) below). The username in a URL is not an authentication credential: scoped pages verify the active Supabase session and account handle.

---

## Monetization: Subscriptions & Jomvera Sponsored Ads

All payments are processed through **Paystack** in **NGN** via `/api/payments/paystack/initialize`, `/api/payments/paystack/verify`, and `/api/payments/paystack/webhook`.

### 1. Jomvera Creator Pro *(Active)*
- **Price:** `₦1,500/month`
- **For:** Creators who want premium creator tools and benefits.
- **Includes:** Verified yellow creator badge, Creator Studio content & monetisation analytics, and exclusive creator benefits.
- Renews monthly through Paystack and activates profile verification immediately upon confirmed payment.

### 2. Jomvera Sponsored Ads *(Active)*
Businesses pay Jomvera to promote their products, services, events, and brands directly to students across campus feeds and Discover.

| Campaign | Price |
| :--- | :--- |
| 1-day promotion | ₦2,000 |
| 3-day promotion | ₦5,000 |
| 7-day promotion | ₦10,000 |
| 14-day promotion | ₦20,000 |
| 30-day promotion | ₦35,000 |

- **Sponsored Ads Manager (`/ads` and Discover → Sponsored Ads):**
  - Create sponsored posts with **images** (up to 5 MB) and **videos** (up to 25 MB) stored in the `sponsored-ads-media` Supabase Storage bucket.
  - Add a **website URL, WhatsApp link/number, or contact link** with a customizable call-to-action button.
  - Select target campus (**FUTA** initially, with additional campuses opening next).
  - Choose campaign duration (1, 3, 7, 14, or 30 days) and **preview the exact advertisement before Paystack payment**.
  - Monitor live **impressions, clicks, CTR, and engagement** tracked via `/api/ads/track`.
  - **Pause, resume, or cancel** eligible campaigns via `PATCH /api/ads/[id]`.
  - View complete **campaign history and printable Paystack receipts** via `GET /api/ads`.
  - Every advertisement displays a prominent, visible **Sponsored** label in previews, campaign dashboards, and student feeds.

### 3. Campus Business Profile Listing *(Active)*
- **Price:** `₦5,000/month`
- **Where:** Discover → Campus Businesses (`/discover` & `/discover/[slug]`)
- **How it works:** Any registered Jomvera user can click **List Your Business (₦5,000/mo)** in Discover to create a dedicated Campus Business page (name, category, campus, location, operating hours, WhatsApp link, promo offer, products/services catalog, and business updates).
- **Complete Account Isolation:** Paying for and running a Campus Business Profile **only activates the listing in the Campus Businesses feed** (`public.businesses`) and **never alters the owner's personal Jomvera account, role, or personal badge**.
- **Account-Wide Business Profile Conversion *(Staged — Hidden for Now)*:** Converting a personal account itself into an X-style Company / Organisation profile remains gated behind `BUSINESS_SUBSCRIPTION_ENABLED = false` in `lib/subscriptions.ts` so personal accounts stay untouched unless explicitly enabled later.

### Paystack Configuration
- Configure `PAYSTACK_SECRET_KEY` and `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` in `.env.local` (use `sk_test_` / `pk_test_` for Test Mode or `sk_live_` / `pk_live_` for Live Mode).
- Optionally configure `PAYSTACK_CREATOR_PRO_MONTHLY_PLAN_CODE` and `PAYSTACK_BUSINESS_MONTHLY_PLAN_CODE` (Jomvera will also auto-resolve or create matching monthly plans in Paystack if omitted).
- Set your Paystack webhook URL to `/api/payments/paystack/webhook` so renewals, cancellations, and sponsored ad payments sync automatically.

---

## Media and Notifications

- Run `pnpm run db:push` to configure the public `post-media` Supabase Storage bucket (15 MB file limit, images + `video/mp4`) and owner-scoped upload/delete policies.
- **Lightweight Video & Image Uploads (1 GB Supabase Storage safeguard):**
  - **All registered users** can upload photos, photo carousels (2–10 images), and short videos (`MP4 / H.264`).
  - **Temporary video limits:** maximum **15 MB** file size and **30 seconds** duration, enforced both client-side and server-side (via binary MP4 `ftyp` / `avc1` / `mvhd` inspection in `lib/media/mp4-validator.ts`).
  - **Client-side compression & thumbnails (`lib/media/client-compress.ts`):** images are automatically downscaled and compressed (WebP/JPEG, max 1600px) before upload; videos automatically generate lightweight WebP/JPEG poster thumbnails and compress in-browser when natively supported (`video/mp4;codecs=avc1`).
  - **Storage capacity guard & swappable provider (`lib/media/storage-provider.ts`):** tracks total stored bytes in PostgreSQL (`post_media.file_size_bytes`) against a 900 MB soft budget protecting the 1 GB Supabase Storage tier. All upload/delete operations go through the `MediaStorageProvider` interface so external video/object storage providers can be swapped in without rewriting the posting flow. External media URLs (`provider: "external"`) are also stored directly in PostgreSQL.
  - **Orphan & delete cleanup:** uploaded files and thumbnails are automatically removed from storage if post creation fails (`POST /api/posts` rollback + `DELETE /api/media/upload`) or when a user deletes a post (`DELETE /api/posts`).
- **Automatic Video Expiry & Storage Management (Supabase Cron):**
  - **Creator expiry choices:** before publishing a video, registered users choose an availability window of **24 hours**, **3 days**, **5 days**, or **7 days** (default `7 days`). The selected expiry duration and exact estimated expiry timestamp are shown before publishing, and active video posts display their remaining availability time (e.g. `Expires in 2d 5h`). Users can also delete their own videos immediately at any time.
  - **Database tracking on `public.posts`:** stores `expires_at`, `media_url`, `storage_provider`, `storage_path`, `media_type`, `expired_at`, `deletion_status` (`active`, `pending_deletion`, `deleting`, `deleted`, `failed`, `retained_external`), `deletion_attempts`, `last_deletion_error`, and `deleted_media_at`.
  - **Immediate server-side enforcement (no reliance on frontend timers):** PostgreSQL RLS (`Posts are viewable by everyone`), `GET /api/posts`, and `/post/[id]` metadata/viewer lookups immediately hide any video once `expires_at <= now()`, `expired_at` is set, or `deletion_status <> 'active'`.
  - **Automated Supabase Cron (`pg_cron` + `pg_net`) & Idempotent Cleanup:**
    - `jomvera-mark-expired-videos` runs every **5 minutes** in Supabase PostgreSQL (`select public.mark_expired_videos();`) to mark past-due videos unavailable immediately, even when users are offline.
    - `jomvera-cleanup-expired-video-files` runs every **15 minutes** (`select public.trigger_expired_video_cleanup_http();`) and dispatches an authenticated `POST /api/cron/expire-videos` call when configured in `public.video_cleanup_cron_config`.
    - `POST /api/cron/expire-videos` (authorized via `Authorization: Bearer <VIDEO_CLEANUP_CRON_SECRET | CRON_SECRET>` or an authenticated Super Admin session) invokes `runExpiredVideoCleanup()` in `lib/media/video-expiry.ts`, which uses `claim_expired_videos_for_cleanup()` (`FOR UPDATE SKIP LOCKED`) to prevent duplicate processing, safely retries failed deletions (up to 5 attempts with cooldown), records runs in `public.video_expiry_cleanup_runs`, and deletes files through the modular `getMediaStorageProvider(storage_provider)` adapter.
  - **Safeguards & analytics preservation:** active videos (`expires_at > now()`) are never deleted; every path is verified to belong strictly to `${author_id}/` and not be referenced by another post in `public.post_media`; expired/deleted posts clear playable media references while preserving the `posts` row and all engagement/analytics records (`likes_count`, `comments_count`, `reposts_count`, `shares_count`, `views_count`, `post_likes`, `post_comments`, `post_reposts`).
  - **Configuring the HTTP cron target in production:**
    1. Set `VIDEO_CLEANUP_CRON_SECRET` (or `CRON_SECRET`) in `.env.local` / your hosting environment.
    2. Insert your deployed endpoint and matching secret into `public.video_cleanup_cron_config` (server/SQL editor only):
       ```sql
       insert into public.video_cleanup_cron_config (id, endpoint_url, cron_secret, enabled)
       values ('default', 'https://<your-domain>/api/cron/expire-videos', '<your-secret>', true)
       on conflict (id) do update
       set endpoint_url = excluded.endpoint_url,
           cron_secret = excluded.cron_secret,
           enabled = excluded.enabled,
           updated_at = now();
       ```
- Likes, comments, reposts, follows, and mentions create persistent notification rows through database triggers. The notification page reads and marks those rows through authenticated API routes, while `LiveRealtimeNotifications.tsx` delivers live in-app toasts and Web Push alerts across iPhone PWA, iPad PWA, Android, and Desktop.

### Real-Time Notification Sound & Scheduled Nigerian Pidgin Push Greetings

- **iPhone-Style Alert Chime (`lib/notifications/notification-sound.ts`):**
  - Synthesizes a crisp tri-tone bell chime (`E5 → G#5 → B5`) using the Web Audio API — no external MP3 files required and works offline in the PWA.
  - Unlocks audio automatically on the user's first interaction and plays on every real-time activity, message, or feed notification.
  - Preview anytime via the **Play Sound** button under **Settings → Notifications**.
  - Service worker (`public/sw.js`) sets `silent: false` explicitly so OS push notifications play sound on delivery (including when offline users turn their mobile data back on).
- **Daily Ordered Nigerian Pidgin Push Notifications (`app/api/cron/engagement-push/route.ts` & `vercel.json`):**
  - Scheduled via Vercel Cron with a **12-hour TTL** so users whose data is off receive the alert as soon as they reconnect.
  - Rotates in exact order every day (**Nigeria Time / WAT = UTC+1**):

| Time (WAT) | UTC Schedule | Focus | Message | Destination |
| :--- | :--- | :--- | :--- | :--- |
| **9:00 AM** | `0 8 * * *` | Morning Vibes | *"Good morning o! ☀️ Oya wake up, come dey active on Jomvera — campus gist don start already!"* | `/home` |
| **2:00 PM** | `0 13 * * *` | Business Sponsored Ads | *"Get business? Make people sabi you! 📣 Oya run Sponsored Ads on Jomvera from ₦2,000 (1 day) — carry your business enter everywhere for campus!"* | `/discover` |
| **7:00 PM** | `0 18 * * *` | Creator Pro Subscription | *"Oya turn Creator Pro! ⭐ Get your Yellow badge, more followers & start to dey earn on Jomvera with Creator Pro (₦1,500/mo). Oya subscribe!"* | `/subscriptions` |
| **10:00 PM** | `0 21 * * *` | Night Vibes | *"Before you sleep o! 🌙 Data don on? One last scroll on Jomvera no go kill anybody — oya enter come catch last gist!"* | `/home` |

  - Manual testing (requires `CRON_SECRET` bearer token or an authenticated superadmin session): `GET /api/cron/engagement-push?slot=9am|2pm|7pm|10pm`.

## Automated Supabase Schema Sync (`pnpm run db:push`)

You do **not** need to manually copy and paste SQL queries into the Supabase Web Dashboard SQL editor whenever you modify `supabase/schema.sql`.

### Quick 1-Minute Setup:
1. Go to your Supabase Dashboard: [https://supabase.com/dashboard/account/tokens](https://supabase.com/dashboard/account/tokens)
2. Click **Generate new token**, name it `Jomvera`, and copy the token (starts with `sbp_...`).
3. Add this line to your `.env.local` file:
   ```env
   SUPABASE_ACCESS_TOKEN=sbp_your_token_here
   ```
4. Now, whenever you make changes to `supabase/schema.sql`, simply run:
   ```powershell
   pnpm run db:push
   ```
   The script directly applies all table schemas, RLS policies, functions, triggers, and full-text indexes to your live Supabase database in seconds!

## Production Live Cutover & Security Checklist

Before switching Jomvera from test mode to live production traffic, configure the following environment variables on your hosting provider (Vercel, etc.):

```env
NEXT_PUBLIC_SITE_URL=https://jomvera.vercel.app
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-key>
SUPABASE_SECRET_KEY=<supabase-secret-key>

# Switch Paystack from sk_test_/pk_test_ to live keys
PAYSTACK_SECRET_KEY=sk_live_...
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=pk_live_...
PAYSTACK_WEBHOOK_SECRET=<paystack-live-webhook-secret>

# Dedicated security secrets
CHAT_E2EE_SECRET=<32-byte-random-hex-secret>
CRON_SECRET=<32-byte-random-hex-secret>
```

### Dashboard URLs to Register
1. **Paystack Dashboard → Settings → API Keys & Webhooks**:
   - Live Webhook URL: `https://jomvera.vercel.app/api/payments/paystack/webhook`
   - Live Callback URL: `https://jomvera.vercel.app/subscriptions`
2. **Supabase Dashboard → Authentication → URL Configuration**:
   - Site URL: `https://jomvera.vercel.app`
   - Redirect URLs:
     - `https://jomvera.vercel.app/auth/callback`
     - `https://jomvera.vercel.app/reset-password`
3. **Contact & Support**:
   - Direct Gmail support & complaints email: `jomverasocial@gmail.com` (`/support`, `/privacy`, `/terms`).

---

## Jomvera Authentication Email System

Responsive, Gmail-, Outlook-, and Apple Mail-compatible authentication emails styled in Jomvera's white, gold, and black palette with `Nunito` typography. Every template uses permanent `https://jomvera.vercel.app/auth/callback` verification links and preserves official Supabase template variables (such as `{{ .TokenHash }}`, `{{ .Email }}`, `{{ .NewEmail }}`, and `{{ .OldEmail }}`) without hardcoded tokens or external mail services.

### Templates

| Badge | Template | Supabase Dashboard Tab | Subject | File Path | Variables Used |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Verify Email** | Confirm Signup | `Confirm signup` | `Welcome to Jomvera — Verify your email` | `./supabase/templates/confirmation.html` | `{{ .TokenHash }}` |
| **Password Reset** | Password Recovery | `Reset password` | `Reset your Jomvera password` | `./supabase/templates/recovery.html` | `{{ .TokenHash }}`, `{{ .Email }}` |
| **Email Update** | Email Change | `Change email address` | `Confirm your new Jomvera email address` | `./supabase/templates/email_change.html` | `{{ .TokenHash }}`, `{{ .Email }}`, `{{ .NewEmail }}` |
| **Instant Sign-In** | Magic Link | `Magic link` | `Your Jomvera sign-in link` | `./supabase/templates/magic_link.html` | `{{ .TokenHash }}`, `{{ .Email }}` |
| **Security Alert** | Email Changed Alert | `Email address changed` | `Security alert: Your Jomvera email address was changed` | `./supabase/templates/email_changed_notification.html` | `{{ .OldEmail }}`, `{{ .Email }}` |

- **Email client support:** Gmail · Outlook · Apple Mail
- **Preview text (Confirm Signup):** `Confirm your email address to activate your Jomvera account and join the campus community.`
- **Supabase Template Variables:** Dynamically injected by Supabase Auth at send time. No tokens or confirmation links are hardcoded.
- **CLI Sync command:**
  ```powershell
  pnpm run auth:emails:push
  ```

### Applying in Supabase Dashboard

1. Open your project in **Supabase Dashboard** and go to **Authentication → Emails (Email Templates)**.
2. Select the template tab (e.g. **Confirm signup**).
3. Paste the **Subject heading** from the table above (for Confirm signup: `Welcome to Jomvera — Verify your email`).
4. Copy the HTML from the matching file in `supabase/templates/*.html`, paste it into the **Message body** editor, and click **Save**.
5. Or sync all 5 templates automatically anytime by running `pnpm run auth:emails:push`.

> **Supabase Plan Note:** On the Supabase Free plan using the default built-in mailer, Supabase restricts modifying hosted email templates until you either configure custom SMTP under **Authentication → SMTP Settings** or upgrade your Supabase project plan. Existing authentication continues to work without interruption.

---

## Business & Campaign Ads Portal

Dedicated URLs for local businesses, young entrepreneurs, and tech companies running campaign ads (separate from personal student accounts):

| Page | Local Path | Live URL | Purpose |
| :--- | :--- | :--- | :--- |
| **Portal Home** | `/business` | `https://jomvera.vercel.app/business` | Public portal overview, Campus Business plans (Basic `₦8,000/mo` · Premium `₦12,000/mo`), and Sponsored Ads pricing (`₦2,000`–`₦35,000`) |
| **Business Registration** | `/business/register` | `https://jomvera.vercel.app/business/register` | Business-only onboarding (skips student profile setup; uses shared Supabase Auth) |
| **Business Dashboard** | `/business/dashboard` | `https://jomvera.vercel.app/business/dashboard` | Manage storefronts, launch Paystack Sponsored Ads, track impressions/clicks, and switch plans |

---

## Official Social Media

- **Instagram:** [@jomvera_](https://instagram.com/jomvera_) (`https://instagram.com/jomvera_`)
- **X (Twitter):** [@JomveraHQ](https://x.com/JomveraHQ) (`https://x.com/JomveraHQ`)
- **WhatsApp:** [+234 812 640 1707](https://wa.me/2348126401707) (`08126401707` · `https://wa.me/2348126401707`)
- **Website:** `https://jomvera.vercel.app` (and `https://jomvera.com` when connected)

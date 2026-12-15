# Jomvera

A modern [Next.js](https://nextjs.org) web application built with React 19 and Tailwind CSS.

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
- Create a post: `/<username>/create` (only the matching signed-in account may publish)
- Subscriptions & Sponsored Ads pricing: `/subscriptions`
- Supabase Auth email templates studio (preview & copy): `/auth/email-templates`

New members sign up with their email, full name, campus (e.g. FUTA, UNILAG, FUOYE), and password, and automatically receive a unique `@handle` for their scoped account URLs. Superadmin access is restricted to administrators. Run `pnpm run db:push` to sync `supabase/schema.sql`. Branded Jomvera Supabase Auth email templates (Confirm Signup, Password Recovery, Email Change, and Magic Link) live in `supabase/templates/*.html`, are wired in `supabase/config.toml`, and can be synced via `pnpm run auth:emails:push` once custom email templates are enabled on your Supabase project. The username in a URL is not an authentication credential: scoped pages verify the active Supabase session and account handle.

---

## Monetization: Subscriptions & Jomvera Sponsored Ads

All payments are processed through **Paystack** in **NGN** via `/api/payments/paystack/initialize`, `/api/payments/paystack/verify`, and `/api/payments/paystack/webhook`.

### 1. Jomvera Creator Pro *(Active)*
- **Price:** `₦3,500/month`
- **For:** Creators who want premium creator tools and benefits.
- **Includes:** Verified yellow creator badge, Creator Studio content & monetisation analytics, and exclusive creator benefits.
- Renews monthly through Paystack and activates profile verification immediately upon confirmed payment.

### 2. Jomvera Sponsored Ads *(Active)*
Businesses pay Jomvera to promote their products, services, events, and brands directly to students across campus feeds and Discover.

| Campaign | Price |
| :--- | :--- |
| 3-day promotion | ₦3,000 |
| 7-day promotion | ₦5,000 |
| 14-day promotion | ₦9,000 |
| 30-day promotion | ₦15,000 |

- **Sponsored Ads Manager (`/ads` and Discover → Sponsored Ads):**
  - Create sponsored posts with **images** (up to 5 MB) and **videos** (up to 25 MB) stored in the `sponsored-ads-media` Supabase Storage bucket.
  - Add a **website URL, WhatsApp link/number, or contact link** with a customizable call-to-action button.
  - Select target campus (**FUTA** initially, with additional campuses opening next).
  - Choose campaign duration (3, 7, 14, or 30 days) and **preview the exact advertisement before Paystack payment**.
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
- Likes, comments, reposts, follows, and mentions create persistent notification rows through database triggers. The notification page reads and marks those rows through authenticated API routes. This is in-app notification processing; web push delivery and a separate background worker are not configured.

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
NEXT_PUBLIC_SITE_URL=https://jomvera.com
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
   - Live Webhook URL: `https://jomvera.com/api/payments/paystack/webhook`
   - Live Callback URL: `https://jomvera.com/subscriptions`
2. **Supabase Dashboard → Authentication → URL Configuration**:
   - Site URL: `https://jomvera.com`
   - Redirect URLs:
     - `https://jomvera.com/auth/callback`
     - `https://jomvera.com/reset-password`
3. **Contact & Support**:
   - Direct Gmail support & complaints email: `jomverasocial@gmail.com` (`/support`, `/privacy`, `/terms`).

]


anything left apart from paystack live key integration, npm run build social links for email template







you know the kind of font used in https://physioaroundme.com/ implement it in my website and tell me the name of the font

if you see the comment section in Video player, make it also black and grey transparent improving the like button there too to be straight and all mobile responsive


make those social media icon for X, Instagram and Whatsapp should  be white and black redesign the whole temp as well integrating material UI CSS into it make all text be SF Compact Rounded font pls 

In the video player view you will notice a video numbers counting e.g 1/2 remove it 

when anyone click  a pic post let it show the back button will use in the video player view remove Jomvera logo and add pic counts like 1/2 so if it is more than one pic they can scroll and it will be 2/3 you understand 

fix this issue when i want to deploy both vercel for frontend and supabase it encounters this error so fix the code and never let that happen




20:07:55.535 Running build in Washington, D.C., USA (East) – iad1
20:07:55.535 Build machine configuration: 2 cores, 8 GB
20:07:55.574 Cloning github.com/subzero443/Jomvera (Branch: master, Commit: 30aa583)
20:07:55.670 Previous build caches not available.
20:07:56.247 Cloning completed: 673.000ms
20:07:57.167 Running "vercel build"
20:07:57.177 Vercel CLI 68.9.0
20:07:57.623 Detected `pnpm-lock.yaml` version 9 generated by pnpm@12.x from package.json#packageManager pnpm@12.21.0
20:07:57.650 Installing dependencies...
20:07:59.038 ? Verifying lockfile against supply-chain policies (676 entries)...
20:07:59.115 Packages are hard linked from the content-addressable store to the virtual store.
20:07:59.115   Content-addressable store is at: /vercel/.local/share/pnpm/store/v11
20:07:59.115   Virtual store is at:             node_modules/.pnpm
20:07:59.224 Downloading @next/swc-linux-x64-gnu@16.4.6: 0.00 B/35.23 MB
20:07:59.727 Downloading @img/sharp-libvips-linux-x64@1.3.4: 0.00 B/8.21 MB
20:08:00.487 Downloading next@16.4.6: 0.00 B/43.66 MB
20:08:00.953 Downloading @supabase/cli-linux-x64@3.2.0: 0.00 B/65.61 MB
20:08:02.088 Downloading @supabase/cli-linux-x64@3.2.0: 17.68 MB/65.61 MB
20:08:03.091 Progress: resolved 596, reused 0, downloaded 232, added 221
20:08:03.337 ✓ Lockfile passes supply-chain policies (676 entries in 4.3s)
20:08:03.340 Lockfile is up to date, resolution step is skipped
20:08:04.412 Progress: resolved 596, reused 0, downloaded 316, added 315
20:08:05.416 Progress: resolved 596, reused 0, downloaded 441, added 438
20:08:06.456 Progress: resolved 596, reused 0, downloaded 572, added 571
20:08:06.499 Packages: +596
20:08:06.501 ++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++++
20:08:06.521 Progress: resolved 596, reused 0, downloaded 596, added 596, done
20:08:06.645 
20:08:06.645 dependencies:
20:08:06.645 + @base-ui/react 1.9.0
20:08:06.645 + @hookform/resolvers 7.0.7
20:08:06.645 + @supabase/ssr 0.12.7
20:08:06.645 + @supabase/supabase-js 2.119.1
20:08:06.645 + @tanstack/react-query 5.108.0
20:08:06.645 + class-variance-authority 0.7.1
20:08:06.645 + clsx 2.1.1
20:08:06.645 + cn 0.5.2
20:08:06.645 + date-fns 4.4.0
20:08:06.645 + lucide-react 1.75.0
20:08:06.645 + motion 14.14.0
20:08:06.645 + next 16.4.6
20:08:06.645 + react 19.3.0
20:08:06.645 + react-dom 19.3.0
20:08:06.645 + react-hook-form 7.92.0
20:08:06.646 + recharts 3.11.0
20:08:06.646 + shadcn 4.23.0
20:08:06.646 + tailwind-merge 3.7.0
20:08:06.646 + tus-js-client 4.3.1
20:08:06.646 + tw-animate-css 1.4.0
20:08:06.646 + zod 4.6.7
20:08:06.646 
20:08:06.646 devDependencies:
20:08:06.646 + @tailwindcss/turbopack 4.3.3
20:08:06.646 + @types/node 20.19.43
20:08:06.646 + @types/react 19.3.0
20:08:06.646 + @types/react-dom 19.3.0
20:08:06.646 + eslint 9.39.5
20:08:06.646 + eslint-config-next 16.4.6
20:08:06.646 + supabase 3.2.0
20:08:06.646 + tailwindcss 4.3.3
20:08:06.646 + typescript 5.9.3
20:08:06.647 
20:08:06.674 Done in 7.7s using pnpm v12.21.0
20:08:06.695 Detected Next.js version: 16.4.6
20:08:06.743 Running "pnpm run build"
20:08:06.784 $ next build
20:08:07.282 ▲ Next.js 16.4.6 (Turbopack)
20:08:07.362   Applying modifyConfig from Vercel
20:08:07.368 ✓ Running next.config.ts took 85ms
20:08:07.375 Attention: Next.js now collects completely anonymous telemetry regarding usage.
20:08:07.375 This information is used to shape Next.js' roadmap and prioritize features.
20:08:07.375 You can learn more, including how to opt-out if you'd not like to participate in this anonymous program, by visiting the following URL:
20:08:07.375 https://nextjs.org/telemetry
20:08:07.375 
20:08:07.382 Warning: Custom Cache-Control headers detected for the following routes:
20:08:07.383   - /_next/static/:path*
20:08:07.383 
20:08:07.383 Setting a custom Cache-Control header can break Next.js development behavior.
20:08:07.407 - Cache Components enabled
20:08:07.409 - Partial Prefetching enabled
20:08:07.409 - Experiments (use with caution):
20:08:07.410   ✓ agentFeedback
20:08:07.411 
20:08:07.413 ⚠ The "middleware" file convention is deprecated. Please use "proxy" instead.
20:08:07.413 
20:08:07.413   To migrate automatically, run:
20:08:07.413   npx @next/codemod@canary middleware-to-proxy .
20:08:07.413 
20:08:07.413   Learn more: https://nextjs.org/docs/messages/middleware-to-proxy
20:08:07.468   Creating an optimized production build ...
20:08:23.548 ✓ Compiled successfully in 16.1s
20:08:23.552   Running TypeScript ...
20:08:38.692   Finished TypeScript in 15.1s ...
20:08:38.695   Collecting page data using 1 worker ...
20:08:39.515   Generating static pages using 1 worker (0/99) ...
20:08:40.286 Error: Route "/[username]/activity": Next.js encountered URL data `usePathname()` in a Client Component outside of `<Suspense>`.
20:08:40.287 
20:08:40.287 This blocks prerendering because the value is only available at runtime.
20:08:40.287 
20:08:40.287 Ways to fix this:
20:08:40.287   - [stream] Wrap the component in `<Suspense fallback={...}>` so the hook value streams in after prerendering
20:08:40.287   - [block] Set `export const instant = false` to allow a blocking route
20:08:40.288 
20:08:40.288 Learn more: https://nextjs.org/docs/messages/blocking-prerender-client-hook
20:08:40.288     at <unknown> (components/jomvera/GlobalScrollMotion.tsx:29:20)
20:08:40.288     at body (<anonymous>)
20:08:40.288     at html (<anonymous>)
20:08:40.289   27 |  */
20:08:40.289   28 | export default function GlobalScrollMotion() {
20:08:40.289 > 29 |   const pathname = usePathname();
20:08:40.289      |                    ^
20:08:40.289   30 |
20:08:40.289   31 |   useEffect(() => {
20:08:40.289   32 |     if (typeof window === "undefined") return; {
20:08:40.289   digest: 'CLIENT_HOOK_DYNAMIC'
20:08:40.289 }
20:08:40.289 To get a more detailed stack trace and pinpoint the issue, try one of the following:
20:08:40.290   - Start the app in development mode by running `next dev`, then open "/[username]/activity" in your browser to investigate the error.
20:08:40.290   - Rerun the production build with `next build --debug-prerender` to generate better stack traces.
20:08:40.290 Error: Route "/[username]/activity": Next.js encountered URL data `usePathname()` in a Client Component outside of `<Suspense>`.
20:08:40.290 
20:08:40.290 This blocks prerendering because the value is only available at runtime.
20:08:40.290 
20:08:40.290 Ways to fix this:
20:08:40.290   - [stream] Wrap the component in `<Suspense fallback={...}>` so the hook value streams in after prerendering
20:08:40.290   - [block] Set `export const instant = false` to allow a blocking route
20:08:40.291 
20:08:40.291 Learn more: https://nextjs.org/docs/messages/blocking-prerender-client-hook
20:08:40.291     at <unknown> (components/jomvera/LiveRealtimeNotifications.tsx:78:20)
20:08:40.291     at body (<anonymous>)
20:08:40.291     at html (<anonymous>)
20:08:40.291   76 |
20:08:40.291   77 | export default function LiveRealtimeNotifications() {
20:08:40.292 > 78 |   const pathname = usePathname();
20:08:40.292      |                    ^
20:08:40.292   79 |   const router = useRouter();
20:08:40.292   80 |   const [liveToast, setLiveToast] = useState<LiveToastItem | null>(null);
20:08:40.292   81 |   const [showEnablePrompt, setShowEnablePrompt] = useState(false); {
20:08:40.292   digest: 'CLIENT_HOOK_DYNAMIC'
20:08:40.292 }
20:08:40.292 To get a more detailed stack trace and pinpoint the issue, try one of the following:
20:08:40.293   - Start the app in development mode by running `next dev`, then open "/[username]/activity" in your browser to investigate the error.
20:08:40.293   - Rerun the production build with `next build --debug-prerender` to generate better stack traces.
20:08:40.293 Error: Route "/[username]/activity": Next.js encountered URL data `usePathname()` in a Client Component outside of `<Suspense>`.
20:08:40.293 
20:08:40.293 This blocks prerendering because the value is only available at runtime.
20:08:40.293 
20:08:40.293 Ways to fix this:
20:08:40.293   - [stream] Wrap the component in `<Suspense fallback={...}>` so the hook value streams in after prerendering
20:08:40.294   - [block] Set `export const instant = false` to allow a blocking route
20:08:40.294 
20:08:40.294 Learn more: https://nextjs.org/docs/messages/blocking-prerender-client-hook
20:08:40.294     at <unknown> (components/jomvera/CookieConsentBanner.tsx:92:20)
20:08:40.294     at body (<anonymous>)
20:08:40.294     at html (<anonymous>)
20:08:40.294   90 |
20:08:40.294   91 | export default function CookieConsentBanner() {
20:08:40.294 > 92 |   const pathname = usePathname();
20:08:40.294      |                    ^
20:08:40.294   93 |   const isAdminRoute =
20:08:40.294   94 |     pathname === "/auth/admin-room" ||
20:08:40.295   95 |     pathname.startsWith("/auth/admin-room/"); {
20:08:40.295   digest: 'CLIENT_HOOK_DYNAMIC'
20:08:40.295 }
20:08:40.295 To get a more detailed stack trace and pinpoint the issue, try one of the following:
20:08:40.295   - Start the app in development mode by running `next dev`, then open "/[username]/activity" in your browser to investigate the error.
20:08:40.295   - Rerun the production build with `next build --debug-prerender` to generate better stack traces.
20:08:40.295 Error occurred prerendering page "/[username]/activity". Read more: https://nextjs.org/docs/messages/prerender-error
20:08:40.295 Export encountered an error on /[username]/activity/page: /[username]/activity, exiting the build.
20:08:40.331 ⨯ Next.js build worker exited with code: 1 and signal: null
20:08:40.364 [ELIFECYCLE] Command failed with exit code 1.
20:08:40.387 Error: [BUILD_UTILS_SPAWN_1] Command "pnpm run build" exited with 1
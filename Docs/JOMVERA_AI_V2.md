# Jomvera AI v2 — Architecture & Operations Guide

## Overview
Jomvera AI v2 extends Jomvera's existing Next.js + Supabase + Gemini architecture into a production scholarship & opportunity assistant while preserving all existing authentication, social feeds, business profiles, partner flows, and Paystack billing.

## Database Migration
- File: `supabase/jomvera_ai_v2.sql` (idempotent, already safe to re-run)
- Extends `public.opportunities` with `funding_type`, `degree_levels`, `eligible_countries`, `study_destinations`, `report_count`, `archived_at`, and duplicate-URL unique index.
- Adds normalized tables with RLS:
  - `student_profiles` (full student academic profile + completion %)
  - `opportunity_sources` (official source registry & verification timestamps)
  - `scholarship_eligibility` (verified eligibility criteria separated from AI text)
  - `scholarship_documents` (required application checklist items)
  - `saved_scholarships`
  - `scholarship_applications` (status, checklist progress, notes, interview prep)
  - `application_documents` (metadata for private Supabase Storage files)
  - `ai_conversations` & `ai_messages`
  - `notification_preferences`
  - `scholarship_reports`
  - `ai_rate_limits` + `check_ai_rate_limit()` RPC
- Read view: `public.scholarships`
- Private Storage bucket: `student-documents` (`public = false`, 5 MB limit, owner-only RLS under `{auth.uid()}/*`).

## Server API Routes
### Student-Facing
- `GET/PUT /api/ai/profile` — Full intelligent student profile (Zod validated, completion %)
- `GET /api/ai/scholarships` — Verified scholarship discovery + deterministic eligibility engine
- `GET/POST/DELETE /api/ai/conversations` — Cloud chat threads
- `GET/POST/DELETE /api/ai/documents` — Private document vault (magic-byte check + signed URLs + Gemini analysis)
- `POST /api/ai/draft` — Grounded document generator (SOP, Personal Statement, Motivation Letter, Essay, CV, Recommendation Letter)
- `GET/POST/DELETE /api/ai/applications` — Application tracker + `?action=interview-prep`
- `GET/PUT /api/ai/notifications` — Deadline reminder & Auto-Hunt preferences
- `POST /api/ai/reports` — Report broken/expired/inaccurate scholarships

### Existing AI Routes (Now Rate-Limited + Gemini Function Calling)
- `POST /api/opportunities/ai-assistant` — Uses Gemini Function Calling (`lib/opportunities/ai-tools.ts`, `lib/opportunities/gemini-tools-chat.ts`) to query verified DB before answering scholarship-specific questions; casual chat stays warm & zero-assumption.
- `POST /api/opportunities/ai-match`
- `POST /api/opportunities/ai-draft`
- `POST /api/opportunities/ai-review-doc`
- `POST /api/opportunities/ai-compare`

### Admin Control Room
- `GET/POST/PATCH/DELETE /api/admin/scholarships` — Super-admin protected CRUD, duplicate-URL check, live source verification, archive expired listings, report resolution, and AI usage stats.
- UI: `components/jomvera/AdminScholarshipsPanel.tsx` mounted in `/auth/admin-room` → AI Insights section.

## Security
- `GEMINI_API_KEY` and `SUPABASE_SECRET_KEY` remain server-only.
- Rate limiting enforced via Supabase RPC `check_ai_rate_limit` (with in-memory fallback).
- File uploads validated by size (5 MB), extension, MIME, and magic bytes (`%PDF`, PNG, JPEG, WEBP).
- Private documents are served strictly via short-lived (10-minute) signed URLs.
- AI strictly separates verified provider criteria from AI-generated explanations and never fabricates achievements or auto-submits applications.

## Modular UI (`/opportunities`)
1. **AI Chat** — `JomveraAiOpportunityPanel.tsx` (default Inbox-style chat + function calling + saved threads)
2. **Verified Matches** — `AiScholarshipDiscoverTab.tsx`
3. **Applications** — `AiApplicationsTrackerTab.tsx`
4. **Docs & Studio** — `AiDocumentVaultTab.tsx` (inline edit, regenerate, PDF/DOCX export)
5. **Profile** — `AiStudentProfileTab.tsx`

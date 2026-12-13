import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function parseDeadlineEndOfDay(rawDate: string): Date | null {
  const trimmed = rawDate.trim();
  if (!trimmed) return null;
  // Support YYYY-MM-DD (set to end of that day UTC so the listing stays active all deadline day)
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T23:59:59.999Z`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDeadlineLabel(date: Date): string {
  return `Deadline: ${date.toLocaleDateString("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })}`;
}

function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      !parsed.hostname.includes(".")
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    const admin = createAdminClient();
    const nowIso = new Date().toISOString();

    // Auto-delete any scholarship/opportunity whose deadline has passed
    await admin
      .from("opportunities")
      .delete()
      .not("deadline_at", "is", null)
      .lte("deadline_at", nowIso);

    const { data, error } = await admin
      .from("opportunities")
      .select(
        "id, slug, poster_id, pillar, category, emoji, title, short_title, summary, reward, location, sponsor, deadline, deadline_at, external_url, source_name, verified_source, highlights, eligibility, tags, featured, status, created_at"
      )
      .eq("status", "open")
      .or(`deadline_at.is.null,deadline_at.gt.${nowIso}`)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const opportunities = (data || []).map((row) => ({
      id: row.id,
      posterId: row.poster_id,
      pillar: row.pillar,
      categoryLabel: row.category || "Scholarship",
      emoji: row.emoji || "🎓",
      title: row.title,
      shortTitle: row.short_title || row.title,
      summary: row.summary,
      reward: row.reward,
      location: row.location,
      sponsor: row.sponsor,
      deadline:
        row.deadline ||
        (row.deadline_at ? formatDeadlineLabel(new Date(row.deadline_at)) : "Open"),
      deadlineAt: row.deadline_at || null,
      sourceName: row.source_name || row.sponsor,
      sourceUrl: row.external_url || undefined,
      verifiedSource: Boolean(row.verified_source),
      highlights: Array.isArray(row.highlights) ? row.highlights : [],
      eligibility:
        Array.isArray(row.eligibility) && row.eligibility.length > 0
          ? row.eligibility
          : ["Open to eligible students"],
      tags: Array.isArray(row.tags) ? row.tags : ["Scholarship"],
      featured: Boolean(row.featured),
      createdAt: row.created_at,
    }));

    return NextResponse.json({ opportunities }, { headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to load scholarships.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to post a scholarship on Jomvera." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid scholarship payload." },
        { status: 400 }
      );
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const sponsor = typeof body.sponsor === "string" ? body.sponsor.trim() : "";
    const reward = typeof body.reward === "string" ? body.reward.trim() : "";
    const location =
      typeof body.location === "string" && body.location.trim()
        ? body.location.trim()
        : "All Campuses in Nigeria";
    const summary = typeof body.summary === "string" ? body.summary.trim() : "";
    const category =
      typeof body.category === "string" && body.category.trim()
        ? body.category.trim().slice(0, 60)
        : "Scholarship";
    const rawDeadline =
      typeof body.deadlineDate === "string" ? body.deadlineDate.trim() : "";
    const rawUrl =
      typeof body.externalUrl === "string" ? body.externalUrl.trim() : "";

    if (title.length < 4) {
      return NextResponse.json(
        { error: "Enter a clear scholarship title (at least 4 characters)." },
        { status: 400 }
      );
    }
    if (sponsor.length < 2) {
      return NextResponse.json(
        { error: "Enter the scholarship provider or organization name." },
        { status: 400 }
      );
    }
    if (reward.length < 2) {
      return NextResponse.json(
        { error: "Enter the scholarship award value (e.g. ₦300,000/year or Full Tuition)." },
        { status: 400 }
      );
    }
    if (summary.length < 12) {
      return NextResponse.json(
        { error: "Add clear scholarship details and how students can apply." },
        { status: 400 }
      );
    }

    const deadlineDate = parseDeadlineEndOfDay(rawDeadline);
    if (!deadlineDate) {
      return NextResponse.json(
        { error: "Select a valid application deadline date." },
        { status: 400 }
      );
    }
    if (deadlineDate.getTime() <= Date.now()) {
      return NextResponse.json(
        { error: "The scholarship deadline must be a future date." },
        { status: 400 }
      );
    }

    const normalizedUrl = rawUrl ? normalizeUrl(rawUrl) : null;
    if (rawUrl && !normalizedUrl) {
      return NextResponse.json(
        { error: "Enter a valid application URL (e.g. https://organization.org/apply)." },
        { status: 400 }
      );
    }

    const eligibilityList = Array.isArray(body.eligibility)
      ? body.eligibility
          .map((item: unknown) => (typeof item === "string" ? item.trim() : ""))
          .filter(Boolean)
          .slice(0, 8)
      : typeof body.eligibility === "string"
        ? body.eligibility
            .split(/\r?\n|,/)
            .map((item: string) => item.trim())
            .filter(Boolean)
            .slice(0, 8)
        : [];

    const highlightsList = Array.isArray(body.highlights)
      ? body.highlights
          .map((item: unknown) => (typeof item === "string" ? item.trim() : ""))
          .filter(Boolean)
          .slice(0, 6)
      : typeof body.highlights === "string"
        ? body.highlights
            .split(/\r?\n|,/)
            .map((item: string) => item.trim())
            .filter(Boolean)
            .slice(0, 6)
        : [];

    const slugBase = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
    const slug = `${slugBase || "scholarship"}-${Date.now().toString(36)}`;

    const admin = createAdminClient();
    const { data: inserted, error: insertError } = await admin
      .from("opportunities")
      .insert([
        {
          slug,
          poster_id: user.id,
          pillar: "education",
          category,
          emoji: "🎓",
          title: title.slice(0, 140),
          short_title: title.slice(0, 72),
          summary: summary.slice(0, 2000),
          reward: reward.slice(0, 120),
          location: location.slice(0, 120),
          sponsor: sponsor.slice(0, 120),
          deadline: formatDeadlineLabel(deadlineDate),
          deadline_at: deadlineDate.toISOString(),
          external_url: normalizedUrl,
          source_name: sponsor.slice(0, 120),
          verified_source: false,
          highlights:
            highlightsList.length > 0
              ? highlightsList
              : [`Award: ${reward.slice(0, 100)}`, `Auto-removes after ${formatDeadlineLabel(deadlineDate)}`],
          eligibility:
            eligibilityList.length > 0
              ? eligibilityList
              : ["Open to eligible students"],
          tags: [category, location.split(",")[0]?.trim() || "Nigeria", "Scholarship"],
          featured: false,
          status: "open",
        },
      ])
      .select(
        "id, poster_id, pillar, category, emoji, title, short_title, summary, reward, location, sponsor, deadline, deadline_at, external_url, source_name, verified_source, highlights, eligibility, tags, featured, created_at"
      )
      .single();

    if (insertError || !inserted) {
      return NextResponse.json(
        { error: insertError?.message || "Unable to publish scholarship." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message: `Scholarship published! It will automatically be deleted after ${formatDeadlineLabel(deadlineDate).replace("Deadline: ", "")}.`,
        opportunity: {
          id: inserted.id,
          posterId: inserted.poster_id,
          pillar: inserted.pillar,
          categoryLabel: inserted.category,
          emoji: inserted.emoji,
          title: inserted.title,
          shortTitle: inserted.short_title || inserted.title,
          summary: inserted.summary,
          reward: inserted.reward,
          location: inserted.location,
          sponsor: inserted.sponsor,
          deadline: inserted.deadline,
          deadlineAt: inserted.deadline_at,
          sourceName: inserted.source_name || inserted.sponsor,
          sourceUrl: inserted.external_url || undefined,
          verifiedSource: Boolean(inserted.verified_source),
          highlights: inserted.highlights || [],
          eligibility: inserted.eligibility || [],
          tags: inserted.tags || [],
          featured: Boolean(inserted.featured),
          createdAt: inserted.created_at,
        },
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to publish scholarship.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id")?.trim() || "";
    if (!id) {
      return NextResponse.json(
        { error: "Scholarship id is required." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("opportunities")
      .select("id, poster_id")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json(
        { error: "Scholarship not found." },
        { status: 404 }
      );
    }

    if (existing.poster_id !== user.id) {
      return NextResponse.json(
        { error: "You can only delete scholarships you posted." },
        { status: 403 }
      );
    }

    const { error: deleteError } = await admin
      .from("opportunities")
      .delete()
      .eq("id", id);

    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      message: "Scholarship deleted.",
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to delete scholarship.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

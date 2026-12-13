import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

const CATEGORY_EMOJI: Record<string, string> = {
  Concert: "🎵",
  "Student Party": "🎉",
  "Technology Event": "💻",
  Hackathon: "⚡",
  "Career Fair": "💼",
  Seminar: "🎓",
  Entrepreneurship: "🚀",
  "Fashion Show": "✨",
};

export async function GET() {
  try {
    const admin = createAdminClient();
    const nowIso = new Date().toISOString();

    // Auto-delete any paid weekly campus event ad whose 7-day window has elapsed
    await admin
      .from("campus_events")
      .delete()
      .not("expires_at", "is", null)
      .lte("expires_at", nowIso);

    const { data, error } = await admin
      .from("campus_events")
      .select(
        "id, organizer_id, title, category, organizer, campus, venue, date_label, ticket_price, description, image_url, registration_url, is_sponsored, attendees_count, expires_at, payment_reference, payment_status, amount_paid, status, created_at"
      )
      .eq("status", "published")
      .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
      .order("created_at", { ascending: false })
      .limit(80);

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const events = (data || []).map((row) => ({
      id: row.id,
      organizerId: row.organizer_id,
      title: row.title,
      category: row.category,
      emoji: CATEGORY_EMOJI[row.category] || "🎉",
      organizer: row.organizer,
      campus: row.campus,
      venue: row.venue,
      dateLabel: row.date_label,
      ticketPrice: row.ticket_price || "Free RSVP",
      description: row.description,
      imageUrl:
        row.image_url ||
        "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=80",
      registrationUrl: row.registration_url || "",
      isSponsored: Boolean(row.is_sponsored),
      attendeesCount: Number(row.attendees_count || 0),
      expiresAt: row.expires_at || null,
      paymentReference: row.payment_reference || null,
      paymentStatus: row.payment_status || "paid",
      amountPaid: Number(row.amount_paid || 5000),
      createdAt: row.created_at,
    }));

    return NextResponse.json({ events }, { headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to load campus events.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

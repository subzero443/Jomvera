import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildSupportGmailUrl } from "@/lib/support";

const ALLOWED_BUNDLES: Record<string, string> = {
  "campus-launch": "Tech Company & Employer Pack (₦250,000 – ₦1,500,000+)",
  "opportunity-drop": "Scholarship Body Partner (₦50,000 – ₦250,000+)",
  "talent-recruitment": "EdTech, Study-Abroad & Recruiting (₦100,000 – ₦500,000+)",
  custom: "Custom Enterprise Partnership",
};

function clean(value: unknown, maxLen: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLen) : "";
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid partner inquiry payload." },
        { status: 400 }
      );
    }

    const record = body as Record<string, unknown>;
    const companyName = clean(record.company_name, 140);
    const contactName = clean(record.contact_name, 120);
    const email = clean(record.email, 160);
    const phone = clean(record.phone, 40);
    const rawBundle = clean(record.bundle_id, 40);
    const bundleId = rawBundle in ALLOWED_BUNDLES ? rawBundle : "custom";
    const bundleLabel = ALLOWED_BUNDLES[bundleId];
    const targetCampuses =
      clean(record.target_campuses, 220) || "All Nigerian Campuses";
    const budgetRange = clean(record.budget_range, 80) || "₦100,000 – ₦500,000";
    const campaignGoal = clean(record.campaign_goal, 2000);

    if (companyName.length < 2) {
      return NextResponse.json(
        { error: "Please enter your company or organisation name." },
        { status: 400 }
      );
    }
    if (contactName.length < 2) {
      return NextResponse.json(
        { error: "Please enter a contact person's name." },
        { status: 400 }
      );
    }
    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Please enter a valid work email address." },
        { status: 400 }
      );
    }
    if (phone.length < 7) {
      return NextResponse.json(
        { error: "Please enter a valid WhatsApp or phone number." },
        { status: 400 }
      );
    }
    if (campaignGoal.length < 10) {
      return NextResponse.json(
        {
          error:
            "Please share a brief overview of your campaign goal or opportunity.",
        },
        { status: 400 }
      );
    }

    const gmailUrl = buildSupportGmailUrl({
      subject: `Jomvera B2B Partnership Inquiry — ${companyName}`,
      body: [
        "Hi Jomvera Partnerships Team,",
        "",
        `Company / Organisation: ${companyName}`,
        `Contact Name: ${contactName}`,
        `Email: ${email}`,
        `WhatsApp / Phone: ${phone}`,
        `Selected Bundle: ${bundleLabel}`,
        `Target Campuses: ${targetCampuses}`,
        `Budget Range: ${budgetRange}`,
        "",
        "Campaign Goal:",
        campaignGoal,
      ].join("\n"),
    });

    let storedInDb = false;
    try {
      const admin = createAdminClient();
      const { error: insertError } = await admin
        .from("partner_inquiries")
        .insert([
          {
            company_name: companyName,
            contact_name: contactName,
            email,
            phone,
            bundle_id: bundleId,
            bundle_label: bundleLabel,
            target_campuses: targetCampuses,
            budget_range: budgetRange,
            campaign_goal: campaignGoal,
            status: "new",
          },
        ]);
      storedInDb = !insertError;
    } catch {
      storedInDb = false;
    }

    return NextResponse.json(
      {
        ok: true,
        storedInDb,
        gmailUrl,
        message: storedInDb
          ? "Proposal request received! Our partnerships team will contact you shortly."
          : "Proposal details prepared! Click 'Send via Gmail' to deliver your brief straight to our partnerships team.",
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to submit partnership inquiry right now.",
      },
      { status: 500 }
    );
  }
}

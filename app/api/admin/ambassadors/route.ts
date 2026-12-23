import { NextRequest, NextResponse } from "next/server";
import { createAdminSessionClient } from "@/lib/supabase/admin-session";
import { createAdminClient } from "@/lib/supabase/admin";

async function verifySuperAdmin() {
  const supabase = await createAdminSessionClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return { ok: false as const, email: "" };

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role, status, email")
    .eq("id", user.id)
    .maybeSingle();

  const resolvedEmail = (profile?.email || user.email || "").trim().toLowerCase();
  const role = String(profile?.role || "").toLowerCase();
  const status = String(profile?.status || "active").toLowerCase();
  const allowed =
    status === "active" &&
    (role === "super_admin" || role === "superadmin" || role === "admin");

  return allowed
    ? { ok: true as const, email: resolvedEmail }
    : { ok: false as const, email: "" };
}

function buildUpdateEmailBody(params: {
  fullName: string;
  username: string;
  campus: string;
  status: "approved" | "rejected";
}) {
  if (params.status === "approved") {
    return {
      subject: `Congratulations ${params.fullName}! Your Jomvera Ambassador Application is Approved 🎉`,
      text: `Hi ${params.fullName} (@${params.username}),\n\nCongratulations! Your application to become a Jomvera Campus Ambassador for ${params.campus} has been APPROVED.\n\nWelcome to the Jomvera Ambassador family! Our team will send you your official printable appointment letter PDF and next onboarding steps.\n\nDiscover Opportunities. Build Connections. Grow Together.\nThe Jomvera Team\nhttps://jomvera.vercel.app`,
    };
  }
  return {
    subject: `Update on your Jomvera Ambassador Application`,
    text: `Hi ${params.fullName} (@${params.username}),\n\nThank you for applying to be a Jomvera Campus Ambassador for ${params.campus}. At this time, we are unable to move forward with your application.\n\nYou're still a valued part of the Jomvera community, and we encourage you to stay active and re-apply in the future.\n\nWarm regards,\nThe Jomvera Team\nhttps://jomvera.vercel.app`,
  };
}

async function trySendResendEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<boolean> {
  const apiKey = (process.env.RESEND_API_KEY || "").trim();
  const fromEmail = (
    process.env.RESEND_FROM_EMAIL || "Jomvera <onboarding@resend.dev>"
  ).trim();
  if (!apiKey) return false;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.to],
        subject: params.subject,
        text: params.text,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function GET() {
  const auth = await verifySuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("ambassador_applications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) {
      return NextResponse.json(
        { error: error.message || "Failed to load ambassador applications." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      applications: data || [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load ambassador applications.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await verifySuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = (await request.json().catch(() => null)) as {
      id?: string;
      status?: "approved" | "rejected" | "pending";
    } | null;

    const id = String(body?.id || "").trim();
    const nextStatus = body?.status;
    if (
      !id ||
      (nextStatus !== "approved" &&
        nextStatus !== "rejected" &&
        nextStatus !== "pending")
    ) {
      return NextResponse.json(
        { error: "Valid application id and status are required." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: updated, error } = await admin
      .from("ambassador_applications")
      .update({
        status: nextStatus,
        reviewed_by: auth.email,
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error || !updated) {
      return NextResponse.json(
        { error: error?.message || "Application not found." },
        { status: 404 }
      );
    }

    let emailSent = false;
    let gmailUrl: string | null = null;

    if (nextStatus === "approved" || nextStatus === "rejected") {
      const mail = buildUpdateEmailBody({
        fullName: updated.full_name,
        username: updated.username,
        campus: updated.campus,
        status: nextStatus,
      });

      emailSent = await trySendResendEmail({
        to: updated.email,
        subject: mail.subject,
        text: mail.text,
      });

      gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
        updated.email
      )}&su=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(
        mail.text
      )}`;
    }

    return NextResponse.json({
      success: true,
      application: updated,
      emailSent,
      gmailUrl,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to update ambassador application.",
      },
      { status: 500 }
    );
  }
}

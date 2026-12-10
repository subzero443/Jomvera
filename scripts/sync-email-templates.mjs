/**
 * Jomvera — Supabase Auth Email Templates Generator & Live Sync Script
 *
 * 1. Writes the 4 Gmail/Outlook-compatible HTML templates to `supabase/templates/*.html`.
 * 2. Optionally pushes all 4 subjects & HTML bodies directly to Supabase Auth via
 *    the Supabase Management API (`PATCH /v1/projects/{ref}/config/auth`) when
 *    SUPABASE_ACCESS_TOKEN is available in `.env.local` (unless `--write-only` is passed).
 *
 * Preserves existing Supabase Auth settings, site URLs, redirect lists, and providers.
 * Does NOT integrate any external email service.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

function loadEnv() {
  const envPath = path.join(rootDir, ".env.local");
  if (!fs.existsSync(envPath)) return {};
  const content = fs.readFileSync(envPath, "utf-8");
  const env = {};
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
      env[key] = val;
    }
  }
  return env;
}

function buildJomveraAuthEmailHtml(input) {
  const highlightsBlock =
    input.highlights && input.highlights.length > 0
      ? `
              <!-- Feature Highlights -->
              <tr>
                <td style="padding: 8px 36px 24px 36px;" class="mobile-pad">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #FAFAF8; border: 1px solid #E5E5E0; border-radius: 14px; border-collapse: separate;">
                    <tr>
                      <td style="padding: 18px 20px;">
                        <p style="margin: 0 0 12px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">
                          What awaits you on Jomvera
                        </p>
                        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${input.highlights
  .map(
    (item, idx) => `                          <tr>
                            <td width="18" valign="top" style="padding: ${idx === 0 ? "0" : "8px"} 10px 0 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 20px; color: #E5A00D; font-weight: 900;">&#9679;</td>
                            <td valign="top" style="padding: ${idx === 0 ? "0" : "8px"} 0 0 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 13px; line-height: 20px; color: #262626;">
                              <strong style="color: #0A0A0A;">${item.label}:</strong> ${item.value}
                            </td>
                          </tr>`
  )
  .join("\n")}
                        </table>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>`
      : "";

  const paragraphsHtml = input.bodyParagraphs
    .map(
      (p) => `                  <p style="margin: 0 0 16px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 15px; line-height: 24px; color: #404040;">
                    ${p}
                  </p>`
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${input.heading} — Jomvera</title>
  <!--[if gte mso 9]>
  <xml>
    <o:OfficeDocumentSettings>
      <o:AllowPNG/>
      <o:PixelsPerInch>96</o:PixelsPerInch>
    </o:OfficeDocumentSettings>
  </xml>
  <![endif]-->
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #F4F4F0; }
    a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; font-size: inherit !important; font-family: inherit !important; font-weight: inherit !important; line-height: inherit !important; }
    @media only screen and (max-width: 600px) {
      .email-container { width: 100% !important; max-width: 100% !important; border-radius: 0 !important; }
      .outer-pad { padding: 16px 10px !important; }
      .mobile-pad { padding-left: 22px !important; padding-right: 22px !important; }
      .header-pad { padding: 24px 22px !important; }
      .hero-title { font-size: 24px !important; line-height: 30px !important; }
      .cta-btn { display: block !important; width: 100% !important; text-align: center !important; box-sizing: border-box !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #F4F4F0; -webkit-font-smoothing: antialiased;">
  <!-- Preheader Text (Hidden in Email Body) -->
  <div style="display: none; font-size: 1px; line-height: 1px; max-height: 0px; max-width: 0px; opacity: 0; overflow: hidden; mso-hide: all;">
    ${input.preheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <!-- Full-Width Wrapper -->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #F4F4F0; width: 100%;">
    <tr>
      <td align="center" style="padding: 36px 16px;" class="outer-pad">
        <!--[if mso]>
        <table role="presentation" align="center" border="0" cellspacing="0" cellpadding="0" width="600">
          <tr>
            <td align="center" valign="top" width="600">
        <![endif]-->

        <!-- Main Card Container -->
        <table role="presentation" class="email-container" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px; width: 100%; background-color: #FFFFFF; border: 1px solid #E5E5E0; border-radius: 20px; overflow: hidden; border-collapse: separate;">

          <!-- Top Jomvera Gold Accent Bar -->
          <tr>
            <td style="background-color: #FCBC0C; height: 5px; line-height: 5px; font-size: 5px;">&nbsp;</td>
          </tr>

          <!-- Black Brand Header -->
          <tr>
            <td style="background-color: #0A0A0A; padding: 26px 36px;" class="header-pad">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <a href="{{ .SiteURL }}" target="_blank" style="text-decoration: none; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 26px; font-weight: 900; letter-spacing: -0.03em; line-height: 1; color: #FFFFFF;">
                      <span style="color: #FCBC0C;">Jom</span><span style="color: #FFFFFF;">vera.</span>
                    </a>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display: inline-block; background-color: #1C1C1C; border: 1px solid #333333; color: #FCBC0C; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 10px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; padding: 6px 12px; border-radius: 999px;">
                      ${input.badge}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content Body -->
          <tr>
            <td style="padding: 36px 36px 16px 36px;" class="mobile-pad">
              <h1 class="hero-title" style="margin: 0 0 14px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 28px; line-height: 34px; font-weight: 900; letter-spacing: -0.025em; color: #0A0A0A;">
                ${input.heading}
              </h1>
              <p style="margin: 0 0 18px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 16px; line-height: 25px; font-weight: 600; color: #171717;">
                ${input.intro}
              </p>
${paragraphsHtml}
            </td>
          </tr>

          <!-- Primary CTA Button (Bulletproof for Gmail & Outlook) -->
          <tr>
            <td align="left" style="padding: 8px 36px 26px 36px;" class="mobile-pad">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" style="border-radius: 12px; background-color: #FCBC0C;">
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{{ .ConfirmationURL }}" style="height:48px;v-text-anchor:middle;width:240px;" arcsize="25%" strokecolor="#0A0A0A" strokeweight="1.5pt" fillcolor="#FCBC0C">
                      <w:anchorlock/>
                      <center style="color:#0A0A0A;font-family:'Segoe UI',Arial,sans-serif;font-size:15px;font-weight:bold;">
                        ${input.ctaLabel}
                      </center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <a href="{{ .ConfirmationURL }}" target="_blank" class="cta-btn" style="display: inline-block; background-color: #FCBC0C; border: 2px solid #0A0A0A; border-radius: 12px; color: #0A0A0A; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 15px; font-weight: 800; line-height: 20px; text-decoration: none; padding: 13px 30px; mso-hide: all;">
                      ${input.ctaLabel} &rarr;
                    </a>
                    <!--<![endif]-->
                  </td>
                </tr>
              </table>
            </td>
          </tr>
${highlightsBlock}
          <!-- Security Notice -->
          <tr>
            <td style="padding: 0 36px 22px 36px;" class="mobile-pad">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #FFFBEB; border-left: 4px solid #FCBC0C; border-radius: 8px;">
                <tr>
                  <td style="padding: 14px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 13px; line-height: 20px; color: #404040;">
                    <strong style="color: #0A0A0A;">${input.securityNoteTitle}:</strong> ${input.securityNoteBody}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Fallback Confirmation Link -->
          <tr>
            <td style="padding: 0 36px 32px 36px;" class="mobile-pad">
              <p style="margin: 0 0 8px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; line-height: 18px; color: #737373;">
                Having trouble clicking the button? Copy and paste this secure link into your browser:
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #FAFAF8; border: 1px solid #E5E5E0; border-radius: 10px;">
                <tr>
                  <td style="padding: 12px 14px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px; line-height: 18px; word-break: break-all; color: #171717;">
                    <a href="{{ .ConfirmationURL }}" target="_blank" style="color: #0A0A0A; text-decoration: underline;">{{ .ConfirmationURL }}</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Clean Footer -->
          <tr>
            <td style="background-color: #FAFAF8; border-top: 1px solid #E5E5E0; padding: 24px 36px;" class="mobile-pad">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; font-weight: 900; letter-spacing: -0.02em; color: #0A0A0A; padding-bottom: 6px;">
                    <span style="color: #E5A00D;">Jom</span><span style="color: #0A0A0A;">vera.</span>
                  </td>
                </tr>
                <tr>
                  <td style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; line-height: 19px; color: #525252; padding-bottom: 10px;">
                    A new generation social platform connecting people, creators, communities and opportunities.
                  </td>
                </tr>
                <tr>
                  <td style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 11px; line-height: 18px; color: #737373;">
                    This automated security email was sent by Jomvera Authentication. Please do not reply directly to this message.
                    &nbsp;&middot;&nbsp;
                    <a href="{{ .SiteURL }}" target="_blank" style="color: #0A0A0A; font-weight: 700; text-decoration: underline;">Visit Jomvera</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>

        <!--[if mso]>
            </td>
          </tr>
        </table>
        <![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;
}

const TEMPLATES = [
  {
    id: "confirmation",
    file: "confirmation.html",
    apiSubjectKey: "mailer_subjects_confirmation",
    apiContentKey: "mailer_templates_confirmation_content",
    subject: "Welcome to Jomvera — Verify your email",
    preheader:
      "Confirm your email address to activate your Jomvera account and start exploring.",
    badge: "Verify Email",
    heading: "Welcome to Jomvera",
    intro:
      "We're glad you're here. Confirm your email address to finish setting up your Jomvera account.",
    bodyParagraphs: [
      "You're one click away from joining a new generation social platform connecting students, creators, communities, local businesses, and life-changing opportunities.",
      "Click the button below to verify your email address and activate full access to your profile.",
    ],
    ctaLabel: "Verify My Email",
    securityNoteTitle: "Security tip",
    securityNoteBody:
      "This verification link is unique to your account and expires automatically. If you did not sign up for Jomvera, you can safely ignore this email.",
    highlights: [
      {
        label: "Campus Feed & Creators",
        value: "Share posts, short videos, and follow voices across your campus.",
      },
      {
        label: "Opportunities & Careers",
        value: "Discover verified scholarships, grants, internships, and events.",
      },
      {
        label: "Campus Businesses",
        value: "Explore trusted student brands, services, and exclusive offers.",
      },
    ],
  },
  {
    id: "recovery",
    file: "recovery.html",
    apiSubjectKey: "mailer_subjects_recovery",
    apiContentKey: "mailer_templates_recovery_content",
    subject: "Reset your Jomvera password",
    preheader:
      "Use this secure one-time link to choose a new password for your Jomvera account.",
    badge: "Password Reset",
    heading: "Reset your password",
    intro:
      "We received a request to reset the password for your Jomvera account ({{ .Email }}).",
    bodyParagraphs: [
      "Click the button below to choose a new password and regain access to your account. For your security, this recovery link can only be used once and will expire shortly.",
    ],
    ctaLabel: "Reset My Password",
    securityNoteTitle: "Didn't request this?",
    securityNoteBody:
      "Your Jomvera account is still secure. You can safely ignore this email and your current password will remain unchanged.",
  },
  {
    id: "email_change",
    file: "email_change.html",
    apiSubjectKey: "mailer_subjects_email_change",
    apiContentKey: "mailer_templates_email_change_content",
    subject: "Confirm your new Jomvera email address",
    preheader:
      "Approve your updated email address to complete your Jomvera account change.",
    badge: "Email Update",
    heading: "Confirm your new email address",
    intro:
      "Confirm updating your Jomvera account email from {{ .Email }} to {{ .NewEmail }}.",
    bodyParagraphs: [
      "Click the button below to approve this email change. Once confirmed, future sign-ins and account notifications will use your updated email address.",
    ],
    ctaLabel: "Confirm New Email",
    securityNoteTitle: "Important",
    securityNoteBody:
      "If you did not initiate this email change on Jomvera, do not click the button above—sign in and update your password immediately.",
  },
  {
    id: "magic_link",
    file: "magic_link.html",
    apiSubjectKey: "mailer_subjects_magic_link",
    apiContentKey: "mailer_templates_magic_link_content",
    subject: "Your Jomvera sign-in link",
    preheader:
      "Use this one-time secure link to sign in to your Jomvera account instantly.",
    badge: "Instant Sign-In",
    heading: "Sign in to Jomvera",
    intro:
      "Use the secure one-time link below to sign in to your Jomvera account ({{ .Email }}).",
    bodyParagraphs: [
      "No password is needed—just click the button below on the device where you want to open Jomvera. This link expires shortly and works only once.",
    ],
    ctaLabel: "Sign In to Jomvera",
    securityNoteTitle: "Keep this link private",
    securityNoteBody:
      "Never share or forward this email. If you didn't request a sign-in link, simply ignore this message.",
  },
];

async function main() {
  const writeOnly = process.argv.includes("--write-only");
  const templatesDir = path.join(rootDir, "supabase", "templates");
  fs.mkdirSync(templatesDir, { recursive: true });

  const patchPayload = {};

  for (const tpl of TEMPLATES) {
    const html = buildJomveraAuthEmailHtml(tpl);
    const outPath = path.join(templatesDir, tpl.file);
    fs.writeFileSync(outPath, html, "utf-8");
    console.log(`Wrote supabase/templates/${tpl.file} (${html.length} bytes)`);

    patchPayload[tpl.apiSubjectKey] = tpl.subject;
    patchPayload[tpl.apiContentKey] = html;
  }

  if (writeOnly) {
    console.log("Write-only mode complete.");
    return;
  }

  const env = { ...process.env, ...loadEnv() };
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || "";
  let projectRef = env.SUPABASE_PROJECT_REF || "";
  if (!projectRef && supabaseUrl) {
    const match = supabaseUrl.match(/https:\/\/([a-z0-9]+)\.supabase\.co/);
    if (match) projectRef = match[1];
  }

  const token = env.SUPABASE_ACCESS_TOKEN;
  if (!token || !projectRef) {
    console.error(
      "Missing SUPABASE_ACCESS_TOKEN or project ref in .env.local. Templates were still written locally to supabase/templates/."
    );
    process.exitCode = 1;
    return;
  }

  const endpoint = `https://api.supabase.com/v1/projects/${projectRef}/config/auth`;
  console.log(`Syncing 4 Auth email templates to Supabase project ${projectRef}...`);

  const res = await fetch(endpoint, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(patchPayload),
  });

  if (!res.ok) {
    const errText = await res.text();
    if (errText.includes("entitlement_required")) {
      console.warn(
        "\n⚠️  Supabase blocked remote template updates for this project right now:\n" +
          "   Custom Auth email templates require either configuring SMTP inside Supabase\n" +
          `   Dashboard (https://supabase.com/dashboard/project/${projectRef}/auth/smtp)\n` +
          "   or upgrading your Supabase plan.\n\n" +
          "   ✅ All 4 templates have been saved locally to supabase/templates/*.html\n" +
          "   ✅ Preview & copy them anytime at http://localhost:3000/auth/email-templates\n" +
          "   ✅ Once enabled in Supabase, re-run `pnpm run auth:emails:push` to sync automatically.\n"
      );
      process.exitCode = 1;
      return;
    }
    throw new Error(`Supabase Auth config update failed (${res.status}): ${errText}`);
  }

  const updated = await res.json();
  console.log("SUCCESS: Supabase Auth email templates updated live!");
  console.log(
    JSON.stringify(
      {
        mailer_subjects_confirmation: updated.mailer_subjects_confirmation,
        mailer_subjects_recovery: updated.mailer_subjects_recovery,
        mailer_subjects_email_change: updated.mailer_subjects_email_change,
        mailer_subjects_magic_link: updated.mailer_subjects_magic_link,
        confirmation_has_var: String(
          updated.mailer_templates_confirmation_content || ""
        ).includes("{{ .ConfirmationURL }}"),
        recovery_has_var: String(
          updated.mailer_templates_recovery_content || ""
        ).includes("{{ .ConfirmationURL }}"),
        email_change_has_var:
          String(updated.mailer_templates_email_change_content || "").includes(
            "{{ .ConfirmationURL }}"
          ) &&
          String(updated.mailer_templates_email_change_content || "").includes(
            "{{ .NewEmail }}"
          ),
        magic_link_has_var: String(
          updated.mailer_templates_magic_link_content || ""
        ).includes("{{ .ConfirmationURL }}"),
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("Failed to sync email templates:", err.message || err);
  process.exitCode = 1;
});

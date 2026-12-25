export type SupabaseAuthEmailTemplateId =
  | "confirmation"
  | "recovery"
  | "email_change"
  | "magic_link"
  | "email_changed_notification";

export interface EmailSummaryRow {
  label: string;
  value: string;
}

export interface SupabaseAuthEmailTemplate {
  id: SupabaseAuthEmailTemplateId;
  name: string;
  dashboardLabel: string;
  configKey: string;
  apiSubjectKey:
    | "mailer_subjects_confirmation"
    | "mailer_subjects_recovery"
    | "mailer_subjects_email_change"
    | "mailer_subjects_magic_link"
    | "mailer_subjects_email_changed_notification";
  apiContentKey:
    | "mailer_templates_confirmation_content"
    | "mailer_templates_recovery_content"
    | "mailer_templates_email_change_content"
    | "mailer_templates_magic_link_content"
    | "mailer_templates_email_changed_notification_content";
  templatePath: string;
  subject: string;
  preheader: string;
  badge: string;
  badgeTone?: "gold" | "alert";
  heading: string;
  intro: string;
  bodyParagraphs: string[];
  ctaLabel: string;
  ctaUrl: string;
  ctaTone?: "gold" | "dark";
  ctaHelper?: string;
  showFallbackUrl?: boolean;
  summaryRows?: EmailSummaryRow[];
  securityNoteTitle: string;
  securityNoteBody: string;
  highlights?: Array<{ label: string; value: string }>;
  variablesUsed: string[];
  html: string;
}

interface EmailTemplateBuildInput {
  preheader: string;
  badge: string;
  badgeTone?: "gold" | "alert";
  heading: string;
  intro: string;
  bodyParagraphs: string[];
  ctaLabel: string;
  ctaUrl: string;
  ctaTone?: "gold" | "dark";
  ctaHelper?: string;
  showFallbackUrl?: boolean;
  summaryRows?: EmailSummaryRow[];
  securityNoteTitle: string;
  securityNoteBody: string;
  highlights?: Array<{ label: string; value: string }>;
}

const EMAIL_FONT =
  "'Nunito', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const CANONICAL_SITE_URL = "https://jomvera.vercel.app";

/**
 * Generates a modern, airy, Gmail- and Outlook-compatible HTML email document
 * using table-based layout, inline styles, Nunito typography, and VML bulletproof buttons.
 *
 * Uses permanent https://jomvera.vercel.app links so verification URLs never break
 * even if external deployment integrations touch Supabase's Site URL.
 */
export function buildJomveraAuthEmailHtml(
  input: EmailTemplateBuildInput
): string {
  const isAlert = input.badgeTone === "alert";
  const isDarkCta = input.ctaTone === "dark";
  const showFallback = input.showFallbackUrl !== false;

  const badgeStyles = isAlert
    ? "background-color: #FFF1F2; border: 1px solid #FECDD3; color: #BE123C;"
    : "background-color: #FEF9E7; border: 1px solid #FDE68A; color: #9A6700;";

  const ctaBg = isDarkCta ? "#0A0A0D" : "#F5B800";
  const ctaColor = isDarkCta ? "#FFFFFF" : "#0A0A0D";

  const summaryRowsBlock =
    input.summaryRows && input.summaryRows.length > 0
      ? `
          <!-- Account Summary Card -->
          <tr>
            <td style="padding: 4px 36px 22px 36px; background-color: #FFFFFF;" class="mobile-pad">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #FAFAF8; border: 1px solid #EFEFE9; border-radius: 14px; border-collapse: separate;">
${input.summaryRows
  .map(
    (row, idx) => `                <tr>
                  <td style="padding: ${idx === 0 ? "15px 18px 12px 18px" : "12px 18px 15px 18px"}; ${idx > 0 ? "border-top: 1px solid #EFEFE9;" : ""}">
                    <div style="font-family: ${EMAIL_FONT}; font-size: 11px; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: #71717A; margin-bottom: 3px;">
                      ${row.label}
                    </div>
                    <div style="font-family: ${EMAIL_FONT}; font-size: 14px; font-weight: 700; color: #0A0A0D; word-break: break-all;">
                      ${row.value}
                    </div>
                  </td>
                </tr>`
  )
  .join("\n")}
              </table>
            </td>
          </tr>`
      : "";

  const highlightsBlock =
    input.highlights && input.highlights.length > 0
      ? `
          <!-- Highlights List -->
          <tr>
            <td style="padding: 4px 36px 24px 36px; background-color: #FFFFFF;" class="mobile-pad">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #FAFAF8; border: 1px solid #EFEFE9; border-radius: 14px; border-collapse: separate;">
                <tr>
                  <td style="padding: 18px 20px;">
                    <p style="margin: 0 0 14px 0; font-family: ${EMAIL_FONT}; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: #9A6700;">
                      Inside Jomvera
                    </p>
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${input.highlights
  .map(
    (item, idx) => `                      <tr>
                        <td width="30" valign="top" style="padding: ${idx === 0 ? "0" : "11px"} 10px 0 0;">
                          <span style="display: inline-block; width: 22px; height: 22px; line-height: 22px; text-align: center; border-radius: 7px; background-color: #FEF3C7; color: #9A6700; font-family: ${EMAIL_FONT}; font-size: 10px; font-weight: 900;">0${idx + 1}</span>
                        </td>
                        <td valign="top" style="padding: ${idx === 0 ? "1px" : "12px"} 0 0 0; font-family: ${EMAIL_FONT}; font-size: 13.5px; line-height: 20px; color: #52525B;">
                          <strong style="color: #0A0A0D; font-weight: 800;">${item.label}</strong> &mdash; ${item.value}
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
      (p) => `              <p style="margin: 0 0 14px 0; font-family: ${EMAIL_FONT}; font-size: 15px; line-height: 24px; color: #52525B;">
                ${p}
              </p>`
    )
    .join("\n");

  const fallbackBlock = showFallback
    ? `
          <!-- Minimal Fallback URL -->
          <tr>
            <td style="padding: 0 36px 28px 36px; background-color: #FFFFFF;" class="mobile-pad">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top: 1px solid #F1F1EC;">
                <tr>
                  <td style="padding-top: 18px;">
                    <p style="margin: 0 0 8px 0; font-family: ${EMAIL_FONT}; font-size: 12px; line-height: 18px; color: #71717A;">
                      Button not working? Copy and paste this secure link into your browser:
                    </p>
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #FAFAF8; border: 1px solid #EFEFE9; border-radius: 10px; border-collapse: separate;">
                      <tr>
                        <td style="padding: 11px 14px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11.5px; line-height: 18px; word-break: break-all; color: #27272A;">
                          <a href="${input.ctaUrl}" target="_blank" style="color: #27272A; text-decoration: none;">${input.ctaUrl}</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>`
    : "";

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
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap" rel="stylesheet" />
  <!--[if gte mso 9]>
  <xml>
    <o:OfficeDocumentSettings>
      <o:AllowPNG/>
      <o:PixelsPerInch>96</o:PixelsPerInch>
    </o:OfficeDocumentSettings>
  </xml>
  <![endif]-->
  <style type="text/css">
    @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap');
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #F5F5F1; font-family: ${EMAIL_FONT}; }
    a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; font-size: inherit !important; font-family: inherit !important; font-weight: inherit !important; line-height: inherit !important; }
    @media only screen and (max-width: 600px) {
      .outer-pad { padding: 16px 10px !important; }
      .email-container { width: 100% !important; max-width: 100% !important; border-radius: 18px !important; }
      .header-pad { padding: 22px 22px 18px 22px !important; }
      .mobile-pad { padding-left: 22px !important; padding-right: 22px !important; }
      .hero-title { font-size: 23px !important; line-height: 29px !important; }
      .cta-btn { display: block !important; width: 100% !important; text-align: center !important; box-sizing: border-box !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #F5F5F1; -webkit-font-smoothing: antialiased;">
  <!-- Preheader Text -->
  <div style="display: none; font-size: 1px; line-height: 1px; max-height: 0px; max-width: 0px; opacity: 0; overflow: hidden; mso-hide: all;">
    ${input.preheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <!-- Full-Width Soft Porcelain Canvas -->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #F5F5F1; width: 100%;">
    <tr>
      <td align="center" style="padding: 40px 16px;" class="outer-pad">
        <!--[if mso]>
        <table role="presentation" align="center" border="0" cellspacing="0" cellpadding="0" width="560">
          <tr>
            <td align="center" valign="top" width="560">
        <![endif]-->

        <!-- Modern Elevated White Card -->
        <table role="presentation" class="email-container" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 560px; width: 100%; background-color: #FFFFFF; border: 1px solid #E9E9E2; border-radius: 22px; overflow: hidden; border-collapse: separate; box-shadow: 0 2px 6px rgba(10, 10, 13, 0.03), 0 16px 40px rgba(10, 10, 13, 0.05);">

          <!-- Sleek Top Signature Gold Accent Bar -->
          <tr>
            <td style="background-color: #F5B800; height: 4px; line-height: 4px; font-size: 4px;">&nbsp;</td>
          </tr>

          <!-- Minimalist Pure White Header -->
          <tr>
            <td style="background-color: #FFFFFF; padding: 26px 36px 20px 36px; border-bottom: 1px solid #F1F1EC;" class="header-pad">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <a href="${CANONICAL_SITE_URL}" target="_blank" style="text-decoration: none; font-family: ${EMAIL_FONT}; font-size: 25px; font-weight: 900; letter-spacing: -0.03em; line-height: 1; color: #0A0A0D;">
                      <span style="color: #F5B800;">Jom</span><span style="color: #0A0A0D;">vera.</span>
                    </a>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display: inline-block; ${badgeStyles} font-family: ${EMAIL_FONT}; font-size: 10.5px; font-weight: 800; letter-spacing: 0.07em; text-transform: uppercase; padding: 5px 12px; border-radius: 999px;">
                      ${input.badge}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Editorial Body Copy -->
          <tr>
            <td style="padding: 34px 36px 10px 36px; background-color: #FFFFFF;" class="mobile-pad">
              <h1 class="hero-title" style="margin: 0 0 12px 0; font-family: ${EMAIL_FONT}; font-size: 26px; line-height: 32px; font-weight: 900; letter-spacing: -0.025em; color: #0A0A0D;">
                ${input.heading}
              </h1>
              <p style="margin: 0 0 14px 0; font-family: ${EMAIL_FONT}; font-size: 15.5px; line-height: 24px; font-weight: 700; color: #27272A;">
                ${input.intro}
              </p>
${paragraphsHtml}
            </td>
          </tr>
${summaryRowsBlock}
          <!-- Modern Primary CTA Button -->
          <tr>
            <td align="left" style="padding: 8px 36px 26px 36px; background-color: #FFFFFF;" class="mobile-pad">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" style="border-radius: 12px; background-color: ${ctaBg};">
                    <!--[if mso]>
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${input.ctaUrl}" style="height:48px;v-text-anchor:middle;width:230px;" arcsize="25%" stroke="f" fillcolor="${ctaBg}">
                      <w:anchorlock/>
                      <center style="color:${ctaColor};font-family:'Segoe UI',Arial,sans-serif;font-size:15px;font-weight:bold;">
                        ${input.ctaLabel}
                      </center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <a href="${input.ctaUrl}" target="_blank" class="cta-btn" style="display: inline-block; background-color: ${ctaBg}; border-radius: 12px; color: ${ctaColor}; font-family: ${EMAIL_FONT}; font-size: 15px; font-weight: 800; line-height: 20px; text-decoration: none; padding: 14px 30px; mso-hide: all;">
                      ${input.ctaLabel} &rarr;
                    </a>
                    <!--<![endif]-->
                  </td>
                </tr>
              </table>
              ${
                input.ctaHelper
                  ? `<p style="margin: 12px 0 0 0; font-family: ${EMAIL_FONT}; font-size: 12px; line-height: 18px; color: #71717A;">${input.ctaHelper}</p>`
                  : ""
              }
            </td>
          </tr>
${highlightsBlock}
          <!-- Refined Security Note -->
          <tr>
            <td style="padding: 0 36px 24px 36px; background-color: #FFFFFF;" class="mobile-pad">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: ${isAlert ? "#FFF1F2" : "#FAFAF8"}; border: 1px solid ${isAlert ? "#FECDD3" : "#EFEFE9"}; border-radius: 12px; border-collapse: separate;">
                <tr>
                  <td style="padding: 13px 16px; font-family: ${EMAIL_FONT}; font-size: 13px; line-height: 20px; color: #52525B;">
                    <strong style="color: #0A0A0D; font-weight: 800;">${input.securityNoteTitle}:</strong> ${input.securityNoteBody}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
${fallbackBlock}
          <!-- Clean Modern Light Footer -->
          <tr>
            <td style="background-color: #FAFAF8; border-top: 1px solid #F1F1EC; padding: 24px 36px;" class="mobile-pad">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" valign="middle" style="padding-bottom: 14px; text-align: center;">
                    <span style="font-family: ${EMAIL_FONT}; font-size: 17px; font-weight: 900; letter-spacing: -0.025em;">
                      <span style="color: #F5B800;">Jom</span><span style="color: #0A0A0D;">vera.</span>
                    </span>
                    <span style="font-family: ${EMAIL_FONT}; font-size: 12px; font-weight: 600; color: #71717A; padding-left: 8px;">
                      Discover Opportunities. Build Connections. Grow Together.
                    </span>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-bottom: 16px; text-align: center;">
                    <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto;">
                      <tr>
                        <td align="center" valign="middle" style="padding: 0 7px;">
                          <a href="https://instagram.com/jomveraofficial" target="_blank" aria-label="Jomvera on Instagram (@jomveraofficial)" style="display: inline-block; width: 42px; height: 42px; line-height: 0; text-decoration: none;">
                            <img src="https://jomvera.vercel.app/images/email/social-instagram.png?v=2" alt="Instagram" width="42" height="42" style="display: block; width: 42px; height: 42px; border: 0; border-radius: 50%; outline: none;" />
                          </a>
                        </td>
                        <td align="center" valign="middle" style="padding: 0 7px;">
                          <a href="https://x.com/Jomveraofficial" target="_blank" aria-label="Jomvera on X (@Jomveraofficial)" style="display: inline-block; width: 42px; height: 42px; line-height: 0; text-decoration: none;">
                            <img src="https://jomvera.vercel.app/images/email/social-x.png?v=2" alt="X" width="42" height="42" style="display: block; width: 42px; height: 42px; border: 0; border-radius: 50%; outline: none;" />
                          </a>
                        </td>
                        <td align="center" valign="middle" style="padding: 0 7px;">
                          <a href="https://whatsapp.com/channel/jomvera" target="_blank" aria-label="Jomvera on WhatsApp" style="display: inline-block; width: 42px; height: 42px; line-height: 0; text-decoration: none;">
                            <img src="https://jomvera.vercel.app/images/email/social-whatsapp.png?v=2" alt="WhatsApp" width="42" height="42" style="display: block; width: 42px; height: 42px; border: 0; border-radius: 50%; outline: none;" />
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="text-align: center; font-family: ${EMAIL_FONT}; font-size: 11.5px; line-height: 18px; color: #71717A;">
                    Need help? Contact
                    <a href="mailto:jomverasocial@gmail.com" style="color: #18181B; font-weight: 700; text-decoration: underline;">jomverasocial@gmail.com</a>
                    &nbsp;&middot;&nbsp;
                    <a href="${CANONICAL_SITE_URL}" target="_blank" style="color: #9A6700; font-weight: 700; text-decoration: underline;">jomvera.vercel.app</a>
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

const RAW_SUPABASE_AUTH_EMAIL_TEMPLATES: Omit<
  SupabaseAuthEmailTemplate,
  "html"
>[] = [
  {
    id: "confirmation",
    name: "Confirm Signup",
    dashboardLabel: "Confirm signup",
    configKey: "confirmation",
    apiSubjectKey: "mailer_subjects_confirmation",
    apiContentKey: "mailer_templates_confirmation_content",
    templatePath: "./supabase/templates/confirmation.html",
    subject: "Welcome to Jomvera — Verify your email",
    preheader:
      "Confirm your email to unlock Jomvera AI, verified scholarships, and student networking across Africa.",
    badge: "Verify Email",
    badgeTone: "gold",
    heading: "Verify your email address",
    intro:
      "Welcome to Jomvera! Confirm your email to activate your account and unlock Jomvera AI.",
    bodyParagraphs: [
      "You're one tap away from independently verified Nigerian & international scholarships matched to your CGPA, AI application tools, and ambitious peers across campuses.",
    ],
    ctaLabel: "Verify My Email",
    ctaUrl:
      "https://jomvera.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=signup",
    ctaTone: "gold",
    ctaHelper: "One-time secure verification link · Expires automatically",
    showFallbackUrl: false,
    highlights: [
      {
        label: "Jomvera AI & Verified Scholarships",
        value:
          "Match with live Nigerian & global awards by course and CGPA, compare options side-by-side, and track deadlines with Auto-Hunt alerts.",
      },
      {
        label: "CV Review & SOP Drafting",
        value:
          "Get instant AI feedback on your CV or statement, draft tailored SOPs & referee emails, and export checklist PDFs.",
      },
      {
        label: "Student Network & Campus Discovery",
        value:
          "Connect with peers across universities, collaborate on projects, and discover trusted campus businesses & events.",
      },
    ],
    securityNoteTitle: "Didn't sign up?",
    securityNoteBody:
      "You can safely ignore this email—no Jomvera account will be activated unless you click the button above.",
    variablesUsed: ["{{ .TokenHash }}"],
  },
  {
    id: "recovery",
    name: "Password Recovery",
    dashboardLabel: "Reset password",
    configKey: "recovery",
    apiSubjectKey: "mailer_subjects_recovery",
    apiContentKey: "mailer_templates_recovery_content",
    templatePath: "./supabase/templates/recovery.html",
    subject: "Reset your Jomvera password",
    preheader:
      "Use this secure one-time link to choose a new password for your Jomvera account.",
    badge: "Password Reset",
    badgeTone: "gold",
    heading: "Reset your password",
    intro: "We received a password reset request for your Jomvera account.",
    bodyParagraphs: [
      "Click the button below to choose a new password and get right back to your saved scholarships, Jomvera AI profile, and reminders.",
    ],
    ctaLabel: "Reset My Password",
    ctaUrl:
      "https://jomvera.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password",
    ctaTone: "gold",
    ctaHelper: "Single-use recovery link · Expires shortly for your security",
    showFallbackUrl: false,
    summaryRows: [{ label: "Account Email", value: "{{ .Email }}" }],
    securityNoteTitle: "Security notice",
    securityNoteBody:
      "If you didn't request a password reset, you can safely ignore this email—your existing password stays unchanged.",
    variablesUsed: ["{{ .TokenHash }}", "{{ .Email }}"],
  },
  {
    id: "email_change",
    name: "Email Change",
    dashboardLabel: "Change email address",
    configKey: "email_change",
    apiSubjectKey: "mailer_subjects_email_change",
    apiContentKey: "mailer_templates_email_change_content",
    templatePath: "./supabase/templates/email_change.html",
    subject: "Confirm your new Jomvera email address",
    preheader:
      "Approve your updated email address to complete your Jomvera account change.",
    badge: "Email Update",
    badgeTone: "gold",
    heading: "Confirm your new email",
    intro:
      "Please confirm that you want to update the email address linked to your Jomvera account.",
    bodyParagraphs: [
      "Once confirmed, future sign-ins, scholarship deadline reminders, and Auto-Hunt alerts will be delivered to your new email address.",
    ],
    ctaLabel: "Confirm New Email",
    ctaUrl:
      "https://jomvera.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=email_change",
    ctaTone: "gold",
    ctaHelper: "Single-use confirmation link · Expires automatically",
    showFallbackUrl: false,
    summaryRows: [
      { label: "Current Email", value: "{{ .Email }}" },
      { label: "New Email", value: "{{ .NewEmail }}" },
    ],
    securityNoteTitle: "Didn't request this change?",
    securityNoteBody:
      "Do not click the button above. Ignore this email and contact jomverasocial@gmail.com immediately.",
    variablesUsed: ["{{ .TokenHash }}", "{{ .Email }}", "{{ .NewEmail }}"],
  },
  {
    id: "magic_link",
    name: "Magic Link",
    dashboardLabel: "Magic link",
    configKey: "magic_link",
    apiSubjectKey: "mailer_subjects_magic_link",
    apiContentKey: "mailer_templates_magic_link_content",
    templatePath: "./supabase/templates/magic_link.html",
    subject: "Your Jomvera sign-in link",
    preheader:
      "Use this secure one-time link to sign in to your Jomvera account instantly.",
    badge: "Instant Sign-In",
    badgeTone: "gold",
    heading: "Sign in to Jomvera",
    intro: "Your one-time sign-in link is ready—no password needed.",
    bodyParagraphs: [
      "Tap the button below to jump straight back into Jomvera AI, your saved scholarships, and your campus network.",
    ],
    ctaLabel: "Sign In to Jomvera",
    ctaUrl:
      "https://jomvera.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=magiclink",
    ctaTone: "gold",
    ctaHelper: "Works once · Expires automatically for your protection",
    showFallbackUrl: false,
    summaryRows: [{ label: "Signing In As", value: "{{ .Email }}" }],
    securityNoteTitle: "Keep this link private",
    securityNoteBody:
      "Never share or forward this email. If you didn't request a sign-in link, simply ignore this message.",
    variablesUsed: ["{{ .TokenHash }}", "{{ .Email }}"],
  },
  {
    id: "email_changed_notification",
    name: "Email Changed Alert",
    dashboardLabel: "Email address changed",
    configKey: "email_changed_notification",
    apiSubjectKey: "mailer_subjects_email_changed_notification",
    apiContentKey: "mailer_templates_email_changed_notification_content",
    templatePath: "./supabase/templates/email_changed_notification.html",
    subject: "Security alert: Your Jomvera email address was changed",
    preheader:
      "The email address on your Jomvera account was recently updated.",
    badge: "Security Alert",
    badgeTone: "alert",
    heading: "Your email address was changed",
    intro:
      "This is a quick security confirmation that the email linked to your Jomvera account has been updated.",
    bodyParagraphs: [
      "If you made this change, no further action is needed—you can continue using Jomvera as usual.",
    ],
    ctaLabel: "Open Jomvera",
    ctaUrl: CANONICAL_SITE_URL,
    ctaTone: "dark",
    ctaHelper: "Sent automatically to protect your Jomvera account",
    showFallbackUrl: false,
    summaryRows: [
      { label: "Previous Email", value: "{{ .OldEmail }}" },
      { label: "Updated Email", value: "{{ .Email }}" },
    ],
    securityNoteTitle: "Didn't authorize this?",
    securityNoteBody:
      "Contact our support team immediately at jomverasocial@gmail.com so we can secure your account.",
    variablesUsed: ["{{ .OldEmail }}", "{{ .Email }}"],
  },
];

export const SUPABASE_AUTH_EMAIL_TEMPLATES: SupabaseAuthEmailTemplate[] =
  RAW_SUPABASE_AUTH_EMAIL_TEMPLATES.map((template) => ({
    ...template,
    html: buildJomveraAuthEmailHtml({
      preheader: template.preheader,
      badge: template.badge,
      badgeTone: template.badgeTone,
      heading: template.heading,
      intro: template.intro,
      bodyParagraphs: template.bodyParagraphs,
      ctaLabel: template.ctaLabel,
      ctaUrl: template.ctaUrl,
      ctaTone: template.ctaTone,
      ctaHelper: template.ctaHelper,
      showFallbackUrl: template.showFallbackUrl,
      summaryRows: template.summaryRows,
      securityNoteTitle: template.securityNoteTitle,
      securityNoteBody: template.securityNoteBody,
      highlights: template.highlights,
    }),
  }));

export function getSamplePreviewHtml(
  template: SupabaseAuthEmailTemplate
): string {
  const sampleTokenMap: Record<SupabaseAuthEmailTemplateId, string> = {
    confirmation: "sample_signup_token",
    recovery: "sample_recovery_token",
    email_change: "sample_email_change_token",
    magic_link: "sample_magic_link_token",
    email_changed_notification: "sample_notification",
  };

  return template.html
    .replaceAll("{{ .TokenHash }}", sampleTokenMap[template.id])
    .replaceAll("{{ .Email }}", "student@jomvera.vercel.app")
    .replaceAll("{{ .OldEmail }}", "old.student@jomvera.vercel.app")
    .replaceAll("{{ .NewEmail }}", "new.student@jomvera.vercel.app");
}

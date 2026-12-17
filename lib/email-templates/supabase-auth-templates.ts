export type SupabaseAuthEmailTemplateId =
  | "confirmation"
  | "recovery"
  | "email_change"
  | "magic_link";

export interface SupabaseAuthEmailTemplate {
  id: SupabaseAuthEmailTemplateId;
  name: string;
  dashboardLabel: string;
  configKey: string;
  apiSubjectKey:
    | "mailer_subjects_confirmation"
    | "mailer_subjects_recovery"
    | "mailer_subjects_email_change"
    | "mailer_subjects_magic_link";
  apiContentKey:
    | "mailer_templates_confirmation_content"
    | "mailer_templates_recovery_content"
    | "mailer_templates_email_change_content"
    | "mailer_templates_magic_link_content";
  templatePath: string;
  subject: string;
  preheader: string;
  badge: string;
  heading: string;
  intro: string;
  bodyParagraphs: string[];
  ctaLabel: string;
  securityNoteTitle: string;
  securityNoteBody: string;
  highlights?: Array<{ label: string; value: string }>;
  variablesUsed: string[];
  html: string;
}

interface EmailTemplateBuildInput {
  preheader: string;
  badge: string;
  heading: string;
  intro: string;
  bodyParagraphs: string[];
  ctaLabel: string;
  ctaUrl: string;
  securityNoteTitle: string;
  securityNoteBody: string;
  highlights?: Array<{ label: string; value: string }>;
}

/**
 * Generates a responsive, Gmail- and Outlook-compatible HTML email document
 * using table-based layout, inline styles, and VML bulletproof buttons.
 *
 * Strictly preserves Supabase Go template placeholders such as
 * {{ .ConfirmationURL }}, {{ .Email }}, {{ .NewEmail }}, and {{ .SiteURL }}.
 */
export function buildJomveraAuthEmailHtml(
  input: EmailTemplateBuildInput
): string {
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
                    <a href="https://jomvera.vercel.app" target="_blank" style="text-decoration: none; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 26px; font-weight: 900; letter-spacing: -0.03em; line-height: 1; color: #FFFFFF;">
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
                    <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${input.ctaUrl}" style="height:48px;v-text-anchor:middle;width:240px;" arcsize="25%" strokecolor="#0A0A0A" strokeweight="1.5pt" fillcolor="#FCBC0C">
                      <w:anchorlock/>
                      <center style="color:#0A0A0A;font-family:'Segoe UI',Arial,sans-serif;font-size:15px;font-weight:bold;">
                        ${input.ctaLabel}
                      </center>
                    </v:roundrect>
                    <![endif]-->
                    <!--[if !mso]><!-->
                    <a href="${input.ctaUrl}" target="_blank" class="cta-btn" style="display: inline-block; background-color: #FCBC0C; border: 2px solid #0A0A0A; border-radius: 12px; color: #0A0A0A; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 15px; font-weight: 800; line-height: 20px; text-decoration: none; padding: 13px 30px; mso-hide: all;">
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
                    <a href="${input.ctaUrl}" target="_blank" style="color: #0A0A0A; text-decoration: underline;">${input.ctaUrl}</a>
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
                    <a href="https://jomvera.vercel.app" target="_blank" style="color: #0A0A0A; font-weight: 700; text-decoration: underline;">Visit Jomvera</a>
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
    variablesUsed: ["{{ .SiteURL }}", "{{ .TokenHash }}"],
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
    variablesUsed: ["{{ .SiteURL }}", "{{ .TokenHash }}", "{{ .Email }}"],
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
    variablesUsed: [
      "{{ .SiteURL }}",
      "{{ .TokenHash }}",
      "{{ .Email }}",
      "{{ .NewEmail }}",
    ],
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
    variablesUsed: ["{{ .SiteURL }}", "{{ .TokenHash }}", "{{ .Email }}"],
  },
];

const TEMPLATE_CTA_URL_MAP: Record<SupabaseAuthEmailTemplateId, string> = {
  confirmation:
    "https://jomvera.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=signup",
  recovery:
    "https://jomvera.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password",
  email_change:
    "https://jomvera.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=email_change",
  magic_link:
    "https://jomvera.vercel.app/auth/callback?token_hash={{ .TokenHash }}&type=magiclink",
};

export const SUPABASE_AUTH_EMAIL_TEMPLATES: SupabaseAuthEmailTemplate[] =
  RAW_SUPABASE_AUTH_EMAIL_TEMPLATES.map((template) => ({
    ...template,
    html: buildJomveraAuthEmailHtml({
      preheader: template.preheader,
      badge: template.badge,
      heading: template.heading,
      intro: template.intro,
      bodyParagraphs: template.bodyParagraphs,
      ctaLabel: template.ctaLabel,
      ctaUrl: TEMPLATE_CTA_URL_MAP[template.id],
      securityNoteTitle: template.securityNoteTitle,
      securityNoteBody: template.securityNoteBody,
      highlights: template.highlights,
    }),
  }));

export function getSamplePreviewHtml(
  template: SupabaseAuthEmailTemplate,
  siteUrl = "https://jomvera.vercel.app"
): string {
  const sampleTokenMap: Record<SupabaseAuthEmailTemplateId, string> = {
    confirmation: "sample_signup_token",
    recovery: "sample_recovery_token",
    email_change: "sample_email_change_token",
    magic_link: "sample_magic_link_token",
  };

  return template.html
    .replaceAll("{{ .TokenHash }}", sampleTokenMap[template.id])
    .replaceAll("{{ .SiteURL }}", siteUrl)
    .replaceAll("{{ .Email }}", "student@jomvera.com")
    .replaceAll("{{ .NewEmail }}", "creator.new@jomvera.com");
}

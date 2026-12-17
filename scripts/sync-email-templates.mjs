#!/usr/bin/env node
/**
 * Syncs Jomvera's 5 branded Supabase Auth HTML email templates from
 * `supabase/templates/*.html` directly to the live Supabase project
 * via the Supabase Management API.
 *
 * Usage:
 *   pnpm run auth:emails:push
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

const TEMPLATES = [
  {
    file: "confirmation.html",
    apiSubjectKey: "mailer_subjects_confirmation",
    apiContentKey: "mailer_templates_confirmation_content",
    subject: "Welcome to Jomvera — Verify your email",
  },
  {
    file: "recovery.html",
    apiSubjectKey: "mailer_subjects_recovery",
    apiContentKey: "mailer_templates_recovery_content",
    subject: "Reset your Jomvera password",
  },
  {
    file: "email_change.html",
    apiSubjectKey: "mailer_subjects_email_change",
    apiContentKey: "mailer_templates_email_change_content",
    subject: "Confirm your new Jomvera email address",
  },
  {
    file: "magic_link.html",
    apiSubjectKey: "mailer_subjects_magic_link",
    apiContentKey: "mailer_templates_magic_link_content",
    subject: "Your Jomvera sign-in link",
  },
  {
    file: "email_changed_notification.html",
    apiSubjectKey: "mailer_subjects_email_changed_notification",
    apiContentKey: "mailer_templates_email_changed_notification_content",
    subject: "Security alert: Your Jomvera email address was changed",
  },
];

function loadEnv() {
  const result = {};
  for (const filename of [".env", ".env.local"]) {
    const filePath = path.join(ROOT, filename);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      result[key] = val;
    }
  }
  return result;
}

async function main() {
  const templatesDir = path.join(ROOT, "supabase", "templates");
  const patchPayload = {};

  for (const tpl of TEMPLATES) {
    const filePath = path.join(templatesDir, tpl.file);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing template file: ${filePath}`);
    }
    const html = fs.readFileSync(filePath, "utf8");
    patchPayload[tpl.apiSubjectKey] = tpl.subject;
    patchPayload[tpl.apiContentKey] = html;
    console.log(`Loaded supabase/templates/${tpl.file} (${html.length} bytes)`);
  }

  const env = { ...loadEnv(), ...process.env };
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || "";
  let projectRef = env.SUPABASE_PROJECT_REF || "";
  if (!projectRef && supabaseUrl) {
    const match = supabaseUrl.match(/https:\/\/([a-z0-9]+)\.supabase\.co/);
    if (match) projectRef = match[1];
  }

  const token = env.SUPABASE_ACCESS_TOKEN;
  if (!token || !projectRef) {
    console.error(
      "Missing SUPABASE_ACCESS_TOKEN or NEXT_PUBLIC_SUPABASE_URL in .env.local."
    );
    process.exitCode = 1;
    return;
  }

  const endpoint = `https://api.supabase.com/v1/projects/${projectRef}/config/auth`;
  console.log(
    `Syncing ${TEMPLATES.length} Auth email templates to Supabase project ${projectRef}...`
  );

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
          "   ✅ All 5 templates are saved locally in supabase/templates/*.html\n" +
          "   ✅ See README.md for dashboard copy/paste steps or re-run `pnpm run auth:emails:push` once enabled.\n"
      );
      process.exitCode = 1;
      return;
    }
    throw new Error(
      `Supabase Auth config update failed (${res.status}): ${errText}`
    );
  }

  const updated = await res.json();
  console.log("SUCCESS: All 5 Supabase Auth email templates synced live!");
  console.log(
    JSON.stringify(
      {
        mailer_subjects_confirmation: updated.mailer_subjects_confirmation,
        mailer_subjects_recovery: updated.mailer_subjects_recovery,
        mailer_subjects_email_change: updated.mailer_subjects_email_change,
        mailer_subjects_magic_link: updated.mailer_subjects_magic_link,
        mailer_subjects_email_changed_notification:
          updated.mailer_subjects_email_changed_notification,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

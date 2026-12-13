export const JOMVERA_SUPPORT_EMAIL = "jomverasocial@gmail.com";

export function buildSupportGmailUrl(options?: {
  subject?: string;
  body?: string;
}): string {
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: JOMVERA_SUPPORT_EMAIL,
  });

  if (options?.subject?.trim()) {
    params.set("su", options.subject.trim());
  }
  if (options?.body?.trim()) {
    params.set("body", options.body.trim());
  }

  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function buildSupportMailtoUrl(options?: {
  subject?: string;
  body?: string;
}): string {
  const params = new URLSearchParams();
  if (options?.subject?.trim()) {
    params.set("subject", options.subject.trim());
  }
  if (options?.body?.trim()) {
    params.set("body", options.body.trim());
  }
  const query = params.toString();
  return `mailto:${JOMVERA_SUPPORT_EMAIL}${query ? `?${query}` : ""}`;
}

import type { Metadata } from "next";
import AuthEmailTemplatesPreview from "@/components/jomvera/AuthEmailTemplatesPreview";

export const metadata: Metadata = {
  title: "Auth Email Templates — Jomvera",
  description:
    "Preview Jomvera's modern Supabase Authentication email templates.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AuthEmailTemplatesPage() {
  return <AuthEmailTemplatesPreview />;
}

import type { Metadata } from "next";
import AuthEmailTemplatesPreview from "@/components/jomvera/AuthEmailTemplatesPreview";

export const metadata: Metadata = {
  title: "Auth Email Templates — Jomvera",
  description:
    "Preview and manage Jomvera's branded Supabase Authentication email templates.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AuthEmailTemplatesPage() {
  return <AuthEmailTemplatesPreview />;
}

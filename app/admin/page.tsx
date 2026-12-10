import { redirect } from "next/navigation";

export default function LegacyAdminPage() {
  redirect("/auth/admin-room");
}

import { redirect } from "next/navigation";
import { getAuthenticatedProfile } from "@/lib/authenticated-profile";

export default async function CreatePostPage() {
  const account = await getAuthenticatedProfile();
  if (!account) redirect("/login");
  redirect(`/${encodeURIComponent(account.handle)}/create`);
}

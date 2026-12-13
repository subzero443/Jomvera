import { redirect } from "next/navigation";

export default async function UserExplorePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const cleaned = decodeURIComponent(username || "").trim().toLowerCase();
  if (cleaned) {
    redirect(`/${encodeURIComponent(cleaned)}/discover`);
  }
  redirect("/discover");
}

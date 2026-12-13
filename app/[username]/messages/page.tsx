import AuthenticatedUserRoute from "@/components/jomvera/AuthenticatedUserRoute";
import MessagesPageClient from "@/components/jomvera/MessagesPageClient";

export default function UserScopedMessagesPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <AuthenticatedUserRoute params={params} section="messages">
      <MessagesPageClient />
    </AuthenticatedUserRoute>
  );
}

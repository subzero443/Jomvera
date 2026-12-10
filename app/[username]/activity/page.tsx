import AuthenticatedUserRoute from "@/components/jomvera/AuthenticatedUserRoute";
import NotificationsPage from "@/app/notifications/page";

export default function UserActivityPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <AuthenticatedUserRoute params={params} section="activity">
      <NotificationsPage />
    </AuthenticatedUserRoute>
  );
}

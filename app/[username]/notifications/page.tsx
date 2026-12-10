import AuthenticatedUserRoute from "@/components/jomvera/AuthenticatedUserRoute";
import NotificationsPage from "@/app/notifications/page";

export default function UserNotificationsPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <AuthenticatedUserRoute params={params} section="notifications">
      <NotificationsPage />
    </AuthenticatedUserRoute>
  );
}

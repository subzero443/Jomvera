import AuthenticatedUserRoute from "@/components/jomvera/AuthenticatedUserRoute";
import SubscriptionsPage from "@/app/subscriptions/page";

export default function UserSubscriptionsPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <AuthenticatedUserRoute params={params} section="subscriptions">
      <SubscriptionsPage />
    </AuthenticatedUserRoute>
  );
}

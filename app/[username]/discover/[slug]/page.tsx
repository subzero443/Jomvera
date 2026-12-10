import AuthenticatedUserRoute from "@/components/jomvera/AuthenticatedUserRoute";
import BusinessProfileDetailPage from "@/app/discover/[slug]/page";

export default function UserDiscoverDetailPage({
  params,
}: {
  params: Promise<{ username: string; slug: string }>;
}) {
  return (
    <AuthenticatedUserRoute params={params} section="discover">
      <BusinessProfileDetailPage />
    </AuthenticatedUserRoute>
  );
}

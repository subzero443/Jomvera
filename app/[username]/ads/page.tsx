import AuthenticatedUserRoute from "@/components/jomvera/AuthenticatedUserRoute";
import SponsoredAdsPage from "@/app/ads/page";

export default function UserSponsoredAdsPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <AuthenticatedUserRoute params={params} section="ads">
      <SponsoredAdsPage />
    </AuthenticatedUserRoute>
  );
}

import AuthenticatedUserRoute from "@/components/jomvera/AuthenticatedUserRoute";
import CreatorRankDashboardPage from "@/app/creator-rank/page";

export default function UserCreatorRankPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <AuthenticatedUserRoute params={params} section="creator-rank">
      <CreatorRankDashboardPage />
    </AuthenticatedUserRoute>
  );
}

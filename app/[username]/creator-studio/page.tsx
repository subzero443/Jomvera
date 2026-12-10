import AuthenticatedUserRoute from "@/components/jomvera/AuthenticatedUserRoute";
import CreatorRankDashboardPage from "@/app/creator-rank/page";

export default function UserCreatorStudioPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <AuthenticatedUserRoute params={params} section="creator-studio">
      <CreatorRankDashboardPage />
    </AuthenticatedUserRoute>
  );
}

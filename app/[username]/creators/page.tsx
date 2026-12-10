import AuthenticatedUserRoute from "@/components/jomvera/AuthenticatedUserRoute";
import DiscoverCreatorsPage from "@/app/creators/page";

export default function UserCreatorsPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <AuthenticatedUserRoute params={params} section="creators">
      <DiscoverCreatorsPage />
    </AuthenticatedUserRoute>
  );
}

import AuthenticatedUserRoute from "@/components/jomvera/AuthenticatedUserRoute";
import DiscoverBusinessesPage from "@/app/discover/page";

export default function UserDiscoverPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <AuthenticatedUserRoute params={params} section="discover">
      <DiscoverBusinessesPage />
    </AuthenticatedUserRoute>
  );
}

import AuthenticatedUserRoute from "@/components/jomvera/AuthenticatedUserRoute";
import OpportunitiesAndEventsPage from "@/app/opportunities/page";

export default function UserOpportunitiesPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <AuthenticatedUserRoute params={params} section="opportunities">
      <OpportunitiesAndEventsPage />
    </AuthenticatedUserRoute>
  );
}

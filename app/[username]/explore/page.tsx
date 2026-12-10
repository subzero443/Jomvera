import AuthenticatedUserRoute from "@/components/jomvera/AuthenticatedUserRoute";
import ExplorePage from "@/app/explore/page";

export default function UserExplorePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <AuthenticatedUserRoute params={params} section="explore">
      <ExplorePage />
    </AuthenticatedUserRoute>
  );
}

import AuthenticatedUserRoute from "@/components/jomvera/AuthenticatedUserRoute";
import HomeFeedPage from "@/app/home/page";

export default function UserHomePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <AuthenticatedUserRoute params={params} section="home">
      <HomeFeedPage />
    </AuthenticatedUserRoute>
  );
}

import AuthenticatedUserRoute from "@/components/jomvera/AuthenticatedUserRoute";
import SettingsPage from "@/app/settings/page";

export default function UserSettingsPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <AuthenticatedUserRoute params={params} section="settings">
      <SettingsPage />
    </AuthenticatedUserRoute>
  );
}

import { UserManagerClient } from "@/components/admin/UserManagerClient";
import { getAuthenticatedContext } from "@/lib/auth";
import { listAdminUsersService } from "@/services/admin.service";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const [auth, users] = await Promise.all([
    getAuthenticatedContext(),
    listAdminUsersService(),
  ]);

  return (
    <UserManagerClient
      initialUsers={users}
      currentAdminId={auth?.userId ?? ""}
    />
  );
}

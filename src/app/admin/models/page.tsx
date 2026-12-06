import { ModelManagerClient } from "@/components/admin/ModelManagerClient";
import { listAdminModelsService } from "@/services/admin.service";

export const dynamic = "force-dynamic";

export default async function AdminModelsPage() {
  const models = await listAdminModelsService();
  return <ModelManagerClient initialModels={models} />;
}

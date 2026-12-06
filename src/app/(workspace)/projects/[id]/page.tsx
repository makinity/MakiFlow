import { notFound, redirect } from "next/navigation";
import { ProjectStudioShell } from "@/components/flow-studio/ProjectStudioShell";
import { getAuthenticatedContext } from "@/lib/auth";
import { listEnabledModelsRepo } from "@/repositories/model.repository";
import { listGenerationsService } from "@/services/generation.service";
import { getProjectService } from "@/services/project.service";
import { listProjectAssetsService } from "@/services/storage.service";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const auth = await getAuthenticatedContext();

  if (!auth) {
    redirect("/login");
  }

  const [project, models, assets, generationsResult] = await Promise.all([
    getProjectService(id),
    listEnabledModelsRepo(),
    listProjectAssetsService({ projectId: id }),
    listGenerationsService({
      projectId: id,
      filter: "all",
      includeTrashed: true,
      page: 1,
      limit: 36,
    }),
  ]);

  if (!project) {
    notFound();
  }

  return (
    <ProjectStudioShell
      project={project}
      models={models}
      initialAssets={assets}
      initialGenerations={generationsResult.items}
    />
  );
}

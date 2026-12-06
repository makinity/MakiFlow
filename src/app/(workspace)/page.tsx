import { getAuthenticatedContext } from "@/lib/auth";
import { listProjectsService, type ProjectCardDTO } from "@/services/project.service";
import { ProjectGrid } from "@/components/projects-hub/ProjectGrid";

export const dynamic = "force-dynamic";

export default async function WorkspaceHomePage() {
  const auth = await getAuthenticatedContext();
  let initialProjects: ProjectCardDTO[] = [];

  if (auth) {
    try {
      const result = await listProjectsService({
        status: "active",
        sort: "last_activity_at",
        order: "desc",
        page: 1,
        limit: 36,
      });
      initialProjects = result.items;
    } catch {
      initialProjects = [];
    }
  }

  return <ProjectGrid initialProjects={initialProjects} />;
}

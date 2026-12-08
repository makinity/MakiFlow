import { getAuthenticatedContext } from "@/lib/auth";
import { listProjectsService, type ProjectCardDTO } from "@/services/project.service";
import { LandingShowcase } from "@/components/landing/LandingShowcase";
import { ProjectGrid } from "@/components/projects-hub/ProjectGrid";

export const dynamic = "force-dynamic";

export default async function WorkspaceHomePage() {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return <LandingShowcase />;
  }

  let initialProjects: ProjectCardDTO[] = [];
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

  return <ProjectGrid initialProjects={initialProjects} />;
}

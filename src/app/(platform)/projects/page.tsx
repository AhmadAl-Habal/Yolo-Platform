import { ProjectManager } from "@/components/project-manager";
import { db } from "@/server/db/client";
import { PageHeader } from "@/components/ui/page-header";
export default async function ProjectsPage() { const projects = await db.project.findMany({ orderBy: { updatedAt: "desc" } }); return <div className="space-y-6"><PageHeader section="Overview" title="Projects" description="Independent workspaces organize each detection use case and its data."/><ProjectManager initialProjects={projects}/></div>; }

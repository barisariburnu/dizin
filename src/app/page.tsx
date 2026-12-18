import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { validSession, ADMIN_COOKIE } from "@/lib/admin";
import { coverInfo } from "@/lib/project-input";
import { Catalog } from "@/components/catalog/catalog";

export default async function HomePage() {
  const cookieStore = await cookies();
  const [projects, admin] = await Promise.all([
    db.project.findMany({ include: coverInfo, orderBy: { createdAt: "desc" } }),
    validSession(cookieStore.get(ADMIN_COOKIE)?.value),
  ]);
  return (
    <Catalog
      initialAdmin={admin}
      initialProjects={projects.map((project) => ({
        ...project,
        createdAt: project.createdAt.toISOString(),
        updatedAt: project.updatedAt.toISOString(),
      }))}
    />
  );
}

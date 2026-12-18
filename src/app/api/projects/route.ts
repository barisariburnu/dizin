import { coverInfo, parseProject } from "@/lib/project-input";
import { reportError } from "@/lib/monitoring.cjs";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/admin";

// GET - Tüm projeleri getir
export async function GET() {
  try {
    const projects = await db.project.findMany({
      include: coverInfo,
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(projects);
  } catch (error) {
    reportError("OP_APP_API_PROJECTS_ROUTE_TS_1", error);
    return NextResponse.json({ error: "Projeler yüklenemedi" }, { status: 500 });
  }
}

// POST - Yeni proje ekle
export async function POST(request: NextRequest) {
  try {
    if (!(await isAdminRequest(request))) {
      return NextResponse.json({ error: "Bu işlem için admin yetkisi gerekli" }, { status: 403 });
    }

    const input = await parseProject(request);
    if (!input.data) return NextResponse.json({ error: input.error }, { status: 400 });
    const { data, image } = input;
    const project = await db.project.create({
      include: coverInfo,
      data: {
        ...data,
        name: data.name!,
        description: data.description!,
        tags: data.tags ?? "",
        cover: image ? { create: image } : undefined,
      },
    });

    return NextResponse.json(project, { status: 201 });
  } catch (error) {
    reportError("OP_APP_API_PROJECTS_ROUTE_TS_2", error);
    return NextResponse.json({ error: "Proje eklenemedi" }, { status: 500 });
  }
}

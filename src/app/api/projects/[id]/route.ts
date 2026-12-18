import { coverInfo, parseProject } from "@/lib/project-input";
import { reportError } from "@/lib/monitoring.cjs";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdminRequest } from "@/lib/admin";

// GET - Tek proje getir
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const project = await db.project.findUnique({
      include: coverInfo,
      where: { id },
    });

    if (!project) {
      return NextResponse.json({ error: "Proje bulunamadı" }, { status: 404 });
    }

    return NextResponse.json(project);
  } catch (error) {
    reportError("OP_APP_API_PROJECTS_ID_ROUTE_TS_1", error);
    return NextResponse.json({ error: "Proje yüklenemedi" }, { status: 500 });
  }
}

// PUT - Proje güncelle
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await isAdminRequest(request))) {
      return NextResponse.json({ error: "Bu işlem için admin yetkisi gerekli" }, { status: 403 });
    }

    const { id } = await params;
    const input = await parseProject(request, true);
    if (!input.data) return NextResponse.json({ error: input.error }, { status: 400 });
    const { data, image } = input;
    const existingProject = await db.project.findUnique({
      include: coverInfo,
      where: { id },
    });

    if (!existingProject) {
      return NextResponse.json({ error: "Proje bulunamadı" }, { status: 404 });
    }

    const project = await db.project.update({
      where: { id },
      include: coverInfo,
      data: {
        ...data,
        cover: image
          ? { upsert: { create: image, update: image } }
          : image === null && existingProject.cover
            ? { delete: true }
            : undefined,
      },
    });

    return NextResponse.json(project);
  } catch (error) {
    reportError("OP_APP_API_PROJECTS_ID_ROUTE_TS_2", error);
    return NextResponse.json({ error: "Proje güncellenemedi" }, { status: 500 });
  }
}

// DELETE - Proje sil
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await isAdminRequest(request))) {
      return NextResponse.json({ error: "Bu işlem için admin yetkisi gerekli" }, { status: 403 });
    }

    const { id } = await params;

    const existingProject = await db.project.findUnique({
      include: coverInfo,
      where: { id },
    });

    if (!existingProject) {
      return NextResponse.json({ error: "Proje bulunamadı" }, { status: 404 });
    }

    await db.project.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    reportError("OP_APP_API_PROJECTS_ID_ROUTE_TS_3", error);
    return NextResponse.json({ error: "Proje silinemedi" }, { status: 500 });
  }
}

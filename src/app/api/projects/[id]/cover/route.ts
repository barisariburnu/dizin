import { db } from "@/lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cover = await db.projectCover.findUnique({ where: { projectId: id } });
  if (!cover) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(cover.image), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

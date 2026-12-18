import type { Project as Record } from "@prisma/client";

export type Project = Omit<Record, "createdAt" | "updatedAt"> & {
  createdAt: string;
  updatedAt: string;
  cover: { projectId: string; automatic: boolean } | null;
};

export const statuses = { ACTIVE: "Aktif", DEVELOPMENT: "Geliştirmede", ARCHIVED: "Arşiv" };
export const sources = { INTERNAL: "Kurum içi", OPEN_SOURCE: "Açık kaynak" };
export const collections = { all: "Tüm uygulamalar", ...sources, favorites: "Favorilerim" };
export type Collection = keyof typeof collections;
export type Status = Project["status"] | "all";
export const sorts = { newest: "En yeni", oldest: "En eski", az: "Ada göre (A–Z)", za: "Ada göre (Z–A)" };
export type Sort = keyof typeof sorts;

export function projectTags(tags: string) {
  return [
    ...new Set(
      tags
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

export function normalize(text: string) {
  return text
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("ı", "i");
}

export function safeUrl(value: string | null) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {
    /* Ignore invalid links in legacy records. */
  }
}

export function coverUrl(project: Project) {
  return project.cover
    ? `/api/projects/${project.id}/cover?v=${encodeURIComponent(project.updatedAt)}`
    : undefined;
}

export type Panel =
  | { type: "login" | "create" }
  | { type: "details" | "edit" | "delete"; project: Project };

export async function requestJson(path: string, method: string, data?: unknown) {
  const response = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    if (response.status === 403) throw new Error("Oturumunuz sona erdi. Lütfen yeniden giriş yapın.");
    throw new Error(result?.error || "İşlem tamamlanamadı. Tekrar deneyin.");
  }
  return result;
}

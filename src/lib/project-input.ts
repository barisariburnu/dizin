import { z } from "zod";
import sharp from "sharp";

const address = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password;
    } catch {
      return false;
    }
  }, "Geçerli bir HTTP veya HTTPS adresi girin.")
  .nullable()
  .transform((value) => value || null);

const fields = z.object({
  name: z.string().trim().min(1, "Uygulama adını girin.").max(120),
  description: z.string().trim().min(1, "Açıklama girin.").max(3000),
  githubUrl: address.optional(),
  liveUrl: address.optional(),
  status: z.enum(["ACTIVE", "DEVELOPMENT", "ARCHIVED"]).optional(),
  source: z.enum(["INTERNAL", "OPEN_SOURCE"]).nullable().optional(),
  tags: z.string().trim().max(500).optional(),
  cover: z.string().max(4_200_000).nullable().optional(),
  automatic: z.boolean().optional(),
});

export const coverInfo = { cover: { select: { projectId: true, automatic: true } } } as const;

export async function parseProject(request: Request, partial = false) {
  if (Number(request.headers?.get("content-length")) > 4_300_000)
    return { error: "Görsel en fazla 3 MB olabilir." };
  const body = await request.json().catch(() => null);
  const result = (partial ? fields.partial() : fields).safeParse(body);
  if (!result.success) {
    const issue = result.error.issues[0];
    return {
      error:
        issue.code === "custom"
          ? issue.message
          : "Uygulama bilgilerini ve alan uzunluklarını kontrol edin.",
    };
  }
  const { cover, automatic = false, ...data } = result.data;
  if (!partial && (!data.name || !data.description)) return { error: "Ad ve açıklama zorunludur." };
  if (cover == null) return { data, image: cover };
  const encoded = /^data:image\/(?:png|jpeg|webp);base64,([a-zA-Z0-9+/=]+)$/.exec(cover);
  if (!encoded) return { error: "PNG, JPEG veya WebP görseli seçin." };
  const bytes = Buffer.from(encoded[1], "base64");
  if (bytes.length > 3 * 1024 * 1024) return { error: "Görsel en fazla 3 MB olabilir." };
  try {
    const input = sharp(bytes, { limitInputPixels: 25_000_000 });
    const meta = await input.metadata();
    if (!["png", "jpeg", "webp"].includes(meta.format)) throw new Error();
    const image = await input
      .rotate()
      .resize({ width: 1600, height: 1200, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 87 })
      .toBuffer();
    return { data, image: { image: new Uint8Array(image), automatic } };
  } catch {
    return { error: "Görsel okunamadı. En fazla 25 megapiksellik bir PNG, JPEG veya WebP seçin." };
  }
}

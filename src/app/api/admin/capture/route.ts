import { NextResponse, type NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/admin";
import { capture, CaptureError } from "@/lib/capture";

let capturing = false;

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request)))
    return NextResponse.json({ error: "Yönetici girişi gerekli." }, { status: 403 });
  const value = (await request.json().catch(() => null))?.url;
  if (typeof value !== "string" || value.length > 2048 || !URL.canParse(value)) {
    return NextResponse.json({ error: "Geçersiz yayın adresi." }, { status: 400 });
  }
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    return NextResponse.json({ error: "Geçersiz yayın adresi." }, { status: 400 });
  }
  if (capturing)
    return NextResponse.json(
      { error: "Başka bir görüntü alınıyor. Biraz sonra tekrar deneyin." },
      { status: 429 },
    );
  capturing = true;
  try {
    const { image, login } = await capture(url, request.signal);
    return NextResponse.json(
      { cover: "data:image/jpeg;base64," + image.toString("base64"), login },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof CaptureError ? error.message : "Sayfaya bağlanılamadı. Adresi ve sunucunun erişimini kontrol edin." },
      { status: 422 },
    );
  } finally {
    capturing = false;
  }
}

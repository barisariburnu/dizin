import { reportError } from "@/lib/monitoring.cjs";
import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_COOKIE,
  SESSION_SECONDS,
  createSession,
  revokeSession,
  isAdminCredentials,
  isAdminRequest,
} from "@/lib/admin";

function isSecureRequest(request: NextRequest) {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0].trim() === "https";
  }

  return request.nextUrl.protocol === "https:";
}

export async function GET(request: NextRequest) {
  return NextResponse.json(
    { isAdmin: await isAdminRequest(request) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  try {
    if (request.headers?.get("sec-fetch-site") === "cross-site") {
      return NextResponse.json({ error: "Geçersiz istek" }, { status: 403 });
    }
    const body = await request.json();
    const username = typeof body?.username === "string" ? body.username : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!isAdminCredentials(username, password)) {
      return NextResponse.json({ error: "Kullanıcı adı veya parola hatalı" }, { status: 401 });
    }

    await revokeSession(request);
    const response = NextResponse.json({ success: true, isAdmin: true });
    response.cookies.set({
      name: ADMIN_COOKIE,
      value: await createSession(),
      httpOnly: true,
      sameSite: "strict",
      path: "/",
      maxAge: SESSION_SECONDS,
      secure: isSecureRequest(request),
    });

    return response;
  } catch (error) {
    reportError("ADMIN_SESSION_FAILURE", error);
    return NextResponse.json({ error: "Giriş işlemi başarısız" }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  await revokeSession(request);
  const response = NextResponse.json({ success: true, isAdmin: false });
  response.cookies.set({
    name: ADMIN_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
    secure: isSecureRequest(request),
  });

  return response;
}

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { db } from "./db";

export const ADMIN_COOKIE = "admin_session";
export const SESSION_SECONDS = 8 * 60 * 60;

function hash(value: string) {
  return createHash("sha256").update(value).digest();
}

export function isAdminCredentials(username: string, password: string) {
  const { ADMIN_USERNAME, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_USERNAME || !ADMIN_PASSWORD) return false;
  return (
    timingSafeEqual(hash(username), hash(ADMIN_USERNAME)) &&
    timingSafeEqual(hash(password), hash(ADMIN_PASSWORD))
  );
}

// Rotating the credentials invalidates existing tokens as well.
function digest(token: string) {
  return createHmac("sha256", process.env.ADMIN_PASSWORD ?? "")
    .update(JSON.stringify([process.env.ADMIN_USERNAME, token]))
    .digest("hex");
}

export async function createSession() {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_SECONDS * 1000);
  await db.adminSession.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  await db.adminSession.create({ data: { digest: digest(token), expiresAt } });
  return token;
}

export async function isAdminRequest(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  return validSession(request.cookies.get(ADMIN_COOKIE)?.value);
}

export async function validSession(token?: string) {
  if (!token || !/^[0-9a-f]{64}$/.test(token) || !process.env.ADMIN_PASSWORD || !process.env.ADMIN_USERNAME)
    return false;
  const session = await db.adminSession.findUnique({ where: { digest: digest(token) } });
  return !!session && session.expiresAt.getTime() > Date.now();
}

export async function revokeSession(request: NextRequest) {
  const token = request.cookies.get(ADMIN_COOKIE)?.value;
  if (token) await db.adminSession.deleteMany({ where: { digest: digest(token) } });
}

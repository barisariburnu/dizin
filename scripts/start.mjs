import { existsSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";

// Standalone changes cwd, while Prisma CLI resolves relative files from prisma/.
if (existsSync(".env")) process.loadEnvFile(".env");
const url = process.env.DATABASE_URL;
if (url?.startsWith("file:") && !isAbsolute(url.slice(5))) {
  process.env.DATABASE_URL = "file:" + resolve("prisma", url.slice(5)).replaceAll("\\", "/");
}
await import("../.next/standalone/server.js");

import { cpSync, rmSync } from "node:fs";

// Keep local credentials out of the generated deployment package.
rmSync(".next/standalone/.env", { force: true });
rmSync(".next/standalone/.env.production", { force: true });

for (const dir of [".next/static", "public"]) {
  cpSync(dir, ".next/standalone/" + dir, { recursive: true });
}

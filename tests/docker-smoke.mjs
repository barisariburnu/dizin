import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { randomBytes } from "node:crypto";

// Run only inside a disposable container. Never connect to the deployment database.
const port = "3139";
const base = "http://127.0.0.1:" + port;
const app = spawn("sh", ["entrypoint.sh"], {
  stdio: "inherit",
  env: {
    ...process.env,
    DATABASE_URL: "file:/app/db/smoke-" + randomBytes(8).toString("hex") + ".db",
    HOSTNAME: "127.0.0.1",
    PORT: port,
    ADMIN_USERNAME: "admin",
    ADMIN_PASSWORD: randomBytes(24).toString("hex"),
    SENTRY_DSN: "",
  },
});
try {
  let response;
  for (let i = 0; i < 60; i++) {
    assert.equal(app.exitCode, null, "Server stopped during startup");
    response = await fetch(base + "/api/projects").catch(() => null);
    if (response) break;
    await delay(500);
  }
  assert.equal(response?.status, 200);
  assert.deepEqual(await response.json(), []);
  const health = await fetch(base + "/api/health");
  assert.equal(health.status, 200);
  assert.match(health.headers.get("cache-control"), /no-store/);
  assert.deepEqual(await health.json(), { status: "ok" });
  const check = (port) => spawnSync("node", ["/app/scripts/healthcheck.mjs"], {
    env: { ...process.env, PORT: port },
    timeout: 5000,
  });
  assert.equal(check(port).status, 0, "Healthy server should pass");
  assert.equal(check("3140").status, 1, "Unreachable server should fail");
  const page = await fetch(base);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Henüz uygulama yok/);
  const unauthorized = await fetch(base + "/api/projects", {
    method: "POST",
    headers: { Cookie: "admin_session=1", "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(unauthorized.status, 403);
  console.log("PASS: empty catalog, healthcheck, rendered home, protected writes");
} finally {
  app.kill();
}

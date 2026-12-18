import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { chromium, type Route } from "playwright-core";
import { allowedTarget } from "./capture-policy.mjs";

// The browser has no direct HTTP access. Resolve and pin a vetted address
// for each request, including subresources and redirect destinations.
async function resource(
  route: Route,
  origin: string,
  budget: { bytes: number; requests: number },
  signal: AbortSignal,
) {
  const request = route.request();
  if (request.method() !== "GET" || --budget.requests < 0 || budget.bytes <= 0) return route.abort();
  const url = new URL(request.url());
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const { address } = await lookup(hostname, { order: "ipv4first" });
  if (!allowedTarget(url, address, origin, process.env.CAPTURE_ALLOWED_HOSTS)) return route.abort();
  const client = url.protocol === "https:" ? https : http;
  const response = await new Promise<http.IncomingMessage>((resolve, reject) => {
    client
      .get(
        {
          hostname: address,
          port: url.port || undefined,
          path: url.pathname + url.search,
          servername: hostname,
          agent: false,
          signal,
          headers: {
            Host: url.host,
            "User-Agent": request.headers()["user-agent"],
            Accept: request.headers().accept || "*/*",
            "Accept-Encoding": "identity",
          },
        },
        resolve,
      )
      .on("error", reject);
  });
  const chunks: Buffer[] = [];
  for await (const chunk of response) {
    budget.bytes -= chunk.length;
    if (budget.bytes < 0) throw new Error("Resource limit exceeded");
    chunks.push(chunk);
  }
  const headers: Record<string, string> = {};
  for (const key of [
    "content-type",
    "location",
    "access-control-allow-origin",
    "content-security-policy",
    "x-content-type-options",
  ]) {
    const value = response.headers[key];
    if (typeof value === "string") headers[key] = value;
  }
  await route.fulfill({ status: response.statusCode, headers, body: Buffer.concat(chunks) });
}

export async function capture(url: URL, cancel: AbortSignal) {
  const signal = AbortSignal.any([cancel, AbortSignal.timeout(18_000)]);
  const browser = await chromium.launch({
    env: Object.fromEntries(
      Object.entries(process.env).filter(([key]) =>
        /^(path|home|userprofile|localappdata|appdata|systemroot|windir|temp|tmp|tmpdir|lang|ld_library_path)$/i.test(
          key,
        ),
      ),
    ),
    executablePath: process.env.CHROMIUM_PATH || undefined,
    chromiumSandbox: true,
    timeout: 8000,
    args: [
      "--proxy-server=http://127.0.0.1:1",
      "--proxy-bypass-list=<-loopback>",
      "--disable-quic",
      "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
    ],
  });
  const close = () => {
    void browser.close().catch(() => {});
  };
  signal.addEventListener("abort", close);
  try {
    signal.throwIfAborted();
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: "tr-TR",
      serviceWorkers: "block",
      acceptDownloads: false,
    });
    const budget = { bytes: 25 * 1024 * 1024, requests: 160 };
    await context.routeWebSocket("**/*", (socket) => socket.close());
    await context.route("**/*", (route) =>
      resource(route, url.origin, budget, signal).catch(() => route.abort().catch(() => {})),
    );
    const page = await context.newPage();
    context.on("page", (other) => {
      if (other !== page) void other.close().catch(() => {});
    });
    const response = await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: 12000 });
    if (!response?.ok()) throw new Error("Page unavailable");
    await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});
    if (await page.locator('input[type="password"]:visible').count()) throw new Error("Login required");
    return await page.screenshot({
      type: "jpeg",
      quality: 85,
      fullPage: false,
      animations: "disabled",
      timeout: 3000,
    });
  } finally {
    signal.removeEventListener("abort", close);
    await browser.close();
  }
}

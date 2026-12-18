import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { chromium } from "playwright-core";
import { allowedTarget } from "./capture-policy.mjs";

export class CaptureError extends Error {}

// The browser has no direct HTTP access. Resolve and pin a vetted address
// for each request, including subresources and redirect destinations.
async function resource(
  url: URL,
  agent: string,
  accept: string,
  origin: string,
  budget: { bytes: number; requests: number },
  signal: AbortSignal,
) {
  if (--budget.requests < 0 || budget.bytes <= 0) throw new CaptureError("Sayfa boyut sınırını aştı.");
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password)
    throw new CaptureError("Yönlendirme adresine izin verilmiyor.");
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const { address } = await lookup(hostname, { order: "ipv4first" }).catch(() => {
    throw new CaptureError("Alan adı çözümlenemedi. Yayın adresini kontrol edin.");
  });
  if (!allowedTarget(url, address, origin, process.env.CAPTURE_ALLOWED_HOSTS))
    throw new CaptureError("Bu sunucuya veya porta ekran görüntüsü için erişim izni verilmemiş.");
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
            "User-Agent": agent,
            Accept: accept,
            "Accept-Encoding": "identity",
          },
        },
        resolve,
      )
      .on("error", reject);
  });
  const status = response.statusCode ?? 502;
  if ([301, 302, 303, 307, 308].includes(status) && response.headers.location) {
    response.destroy();
    return { redirect: new URL(response.headers.location, url) };
  }
  const chunks: Buffer[] = [];
  for await (const chunk of response) {
    budget.bytes -= chunk.length;
    if (budget.bytes < 0) throw new CaptureError("Sayfa boyut sınırını aştı.");
    chunks.push(chunk);
  }
  const headers: Record<string, string> = {};
  for (const key of [
    "content-type",
    "access-control-allow-origin",
    "content-security-policy",
    "x-content-type-options",
  ]) {
    const value = response.headers[key];
    if (typeof value === "string") headers[key] = value;
  }
  return { status, headers, body: Buffer.concat(chunks) };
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
    // Only the Docker launcher enforces Landlock + seccomp instead of namespaces.
    chromiumSandbox: process.env.CHROMIUM_PATH !== "/usr/local/bin/capture-browser",
    timeout: 8000,
    args: [
      "--proxy-server=http://127.0.0.1:1",
      "--proxy-bypass-list=<-loopback>",
      "--disable-quic",
      "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
    ],
  }).catch(() => {
    throw new CaptureError("Ekran görüntüsü tarayıcısı başlatılamadı. Sunucu yapılandırmasını kontrol edin.");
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
    const page = await context.newPage();
    context.on("page", (other) => {
      if (other !== page) void other.close().catch(() => {});
    });
    // Playwright only routes the first request in an HTTP redirect chain.
    // Fetch each document hop here, then render at its real final origin.
    const agent = await page.evaluate(() => navigator.userAgent);
    let target = url;
    let document;
    for (let hops = 0; hops <= 8; hops++) {
      const result = await resource(target, agent, "text/html,application/xhtml+xml,*/*", url.origin, budget, signal);
      if (result.redirect) {
        target = result.redirect;
        continue;
      }
      if (result.status < 200 || result.status >= 300)
        throw new CaptureError(`Sayfaya erişilemedi (HTTP ${result.status}).`);
      document = result;
      break;
    }
    if (!document) throw new CaptureError("Sayfa çok fazla yönlendirme yapıyor.");
    const initial = document;
    await context.route("**/*", async (route) => {
      const request = route.request();
      try {
        if (request.method() !== "GET") return await route.abort();
        const result = await resource(
          new URL(request.url()), agent, request.headers().accept || "*/*", url.origin, budget, signal,
        );
        if (result.redirect) return await route.abort();
        await route.fulfill(result);
      } catch {
        await route.abort().catch(() => {});
      }
    });
    await page.route("**/*", (route) => route.fulfill(initial), { times: 1 });
    const response = await page.goto(target.href, { waitUntil: "domcontentloaded", timeout: 12000 });
    if (!response?.ok()) throw new CaptureError("Sayfa yüklenemedi.");
    await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});
    const login = await page.locator('input[type="password"]:visible').count() > 0;
    const image = await page.screenshot({
      type: "jpeg",
      quality: 85,
      fullPage: false,
      animations: "disabled",
      timeout: 3000,
    });
    return { image, login };
  } catch (error) {
    if (signal.aborted || (error instanceof Error && error.name === "TimeoutError"))
      throw new CaptureError("Sayfa zamanında yüklenemedi. Tekrar deneyin.");
    throw error;
  } finally {
    signal.removeEventListener("abort", close);
    await browser.close();
  }
}

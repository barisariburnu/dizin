import test from "node:test";
import assert from "node:assert/strict";
import { allowedTarget } from "../src/lib/capture-policy.mjs";

test("capture permits HTTP(S) on public destinations without embedded credentials", () => {
  const url = new URL("https://www.example.org/");
  assert.ok(allowedTarget(url, "93.184.216.34", url.origin));
  for (const value of ["ftp://example.org", "https://example.org:8443", "https://user:pass@example.org"]) {
    assert.equal(allowedTarget(new URL(value), "93.184.216.34", url.origin), false);
  }
});

test("local services and metadata stay blocked even if a trusted host resolves there", () => {
  const url = new URL("https://portal.example.org/");
  for (const ip of ["127.0.0.1", "169.254.169.254", "0.0.0.0", "::1", "::ffff:127.0.0.1", "168.63.129.16"]) {
    assert.equal(allowedTarget(url, ip, url.origin, url.host), false, ip);
  }
});

test("private resources require an exact allowlisted host, port and initial origin", () => {
  const url = new URL("https://portal.example.org:8443/");
  const ip = "10.1.1.5";
  assert.equal(allowedTarget(url, ip, url.origin), false);
  assert.equal(allowedTarget(url, ip, url.origin, "example.org"), false);
  assert.equal(allowedTarget(url, ip, "https://public.example.org", url.host), false);
  assert.ok(allowedTarget(url, ip, url.origin, "apps.example.org, portal.example.org:8443"));
});

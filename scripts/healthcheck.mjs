const port = process.env.PORT || "3000";
try {
  const response = await fetch(`http://127.0.0.1:${port}/api/health`, {
    redirect: "error",
    signal: AbortSignal.timeout(4000),
  });
  if (response.status !== 200 || (await response.json()).status !== "ok") {
    throw new Error(`Unexpected health response (HTTP ${response.status})`);
  }
} catch (error) {
  console.error("Dizin healthcheck failed:", error.message);
  process.exitCode = 1;
}

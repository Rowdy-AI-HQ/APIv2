// Shell gateway: Website/Card -> APIv3 -> APIv2 -> Cloudflare Container Rowdy-Shell.
// Workers cannot run Linux/node-pty; the real shell is the Container.
// Browser needs NO server/token fields: endpoint is built into the website,
// and the container token stays server-side in secrets:
//   ROWDYX_SHELL_URL  e.g. https://rowdy-shell.<account>.workers.dev
//   ROWDYX_TOKEN      token the Rowdy-Shell container requires
// Browser access is restricted to Rowdy origins; direct token access also works.
const ALLOWED_ORIGINS = [
  "https://rowdy-ai-hq.github.io",
];
export function shellConfigured(env) { return !!(env && env.ROWDYX_SHELL_URL && env.ROWDYX_TOKEN); }
export function shellHealth(env) {
  return { ok: true, service: "Rowdy shell gateway", runtime: "htch-runtime",
    configured: shellConfigured(env), auth: "server-side token + origin allowlist",
    flow: "Website -> APIv3 /shell -> APIv2 /shell -> Cloudflare Container Rowdy-Shell",
    note: shellConfigured(env)
      ? "WebSocket /shell routes to the Rowdy-Shell Cloudflare Container (node-pty bash -l)."
      : "Not configured: set ROWDYX_SHELL_URL and ROWDYX_TOKEN secrets on APIv2." };
}
function tokenOk(given, expected) {
  if (!given || !expected || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
export async function shellGateway(request, env, json) {
  const url = new URL(request.url);
  if (url.pathname === "/shell/health") return json(shellHealth(env || {}));
  if (!shellConfigured(env)) return json({ ok: false, error: "shell_not_configured", ...shellHealth(env || {}) }, 503);
  const given = url.searchParams.get("token") || request.headers.get("x-rowdyx-token");
  const origin = request.headers.get("origin") || "";
  const browserOk = ALLOWED_ORIGINS.includes(origin);
  if (!browserOk && !tokenOk(given, env.ROWDYX_TOKEN))
    return json({ ok: false, error: "unauthorized", note: "Rowdy website origin or RowdyX token required." }, 401);
  if ((request.headers.get("upgrade") || "").toLowerCase() !== "websocket")
    return json({ ok: true, ...shellHealth(env), hint: "Connect a WebSocket to /shell (built into the Remote page)." });
  const upstream = new URL("/shell", env.ROWDYX_SHELL_URL);
  upstream.searchParams.set("token", env.ROWDYX_TOKEN);
  const headers = new Headers(request.headers);
  headers.set("x-rowdyx-token", env.ROWDYX_TOKEN);
  try { return await fetch(upstream.toString(), { method: "GET", headers }); }
  catch (e) { return json({ ok: false, error: "shell_upstream_unreachable", detail: String(e && e.message || e) }, 502); }
}

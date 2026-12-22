// Shell gateway: Cloudflare Workers cannot run Linux or node-pty.
// This module only authenticates and routes the WebSocket to the user's
// RowdyX Linux server (node-pty bash -l) configured by secret:
//   ROWDYX_SHELL_URL  e.g. https://shell.example.com  (Cloudflare Tunnel)
//   ROWDYX_TOKEN      same token the RowdyX shell server requires
// Set with: npx wrangler secret put ROWDYX_SHELL_URL / ROWDYX_TOKEN
// Without them /shell returns an honest 503 shell_not_configured.
export function shellConfigured(env) { return !!(env && env.ROWDYX_SHELL_URL && env.ROWDYX_TOKEN); }
export function shellHealth(env) {
  return { ok: true, service: "Rowdy shell gateway", runtime: "htch-runtime",
    configured: shellConfigured(env), auth: "token",
    note: shellConfigured(env)
      ? "WebSocket /shell routes to your RowdyX Linux server (node-pty bash -l)."
      : "Not configured: set ROWDYX_SHELL_URL and ROWDYX_TOKEN secrets. Workers cannot run Linux/node-pty; the real shell runs on your RowdyX server." };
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
  if (!tokenOk(given, env.ROWDYX_TOKEN)) return json({ ok: false, error: "unauthorized", note: "RowdyX token required; no public unauthenticated shell." }, 401);
  if ((request.headers.get("upgrade") || "").toLowerCase() !== "websocket")
    return json({ ok: true, ...shellHealth(env), hint: "Connect a WebSocket to /shell?token=… (xterm.js Shell tab)." });
  const upstream = new URL("/shell", env.ROWDYX_SHELL_URL);
  upstream.searchParams.set("token", env.ROWDYX_TOKEN);
  const headers = new Headers(request.headers);
  headers.set("x-rowdyx-token", env.ROWDYX_TOKEN);
  try { return await fetch(upstream.toString(), { method: "GET", headers }); }
  catch (e) { return json({ ok: false, error: "shell_upstream_unreachable", detail: String(e && e.message || e) }, 502); }
}

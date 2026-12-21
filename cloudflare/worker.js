// APIv2 — Rowdy Cloudflare Worker
// Owner: Jayden Imel <palmyflask@outlook.com>
// Deployed as: https://apiv2.areturns13.workers.dev

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "content-type, accept",
};

function json(body, status) {
  return new Response(JSON.stringify(body, null, 2), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8", ...CORS_HEADERS },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const service = (env && env.SERVICE_NAME) || "APIv2";
    const version = (env && env.SERVICE_VERSION) || "0.1.0";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== "GET") {
      return json({ ok: false, error: "method_not_allowed", service }, 405);
    }

    switch (url.pathname) {
      case "/":
        return json({
          ok: true,
          service,
          version,
          description: "Rowdy Cloudflare Worker service",
          endpoints: ["/health", "/version"],
          website: "https://palmyflask.github.io/Rowdy-Website/",
        });
      case "/health":
        return json({ ok: true, status: "healthy", service, version, time: new Date().toISOString() });
      case "/version":
        return json({ ok: true, service, version });
      default:
        return json({ ok: false, error: "not_found", path: url.pathname, service }, 404);
    }
  },
};

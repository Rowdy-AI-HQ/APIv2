import test from "node:test";
import assert from "node:assert/strict";
import worker, { handleRequest, buildDeck, localReply } from "../cloudflare/worker.js";
const req = (path, init) => new Request("https://apiv2.areturns13.workers.dev" + path, init);
test("health and version are real JSON routes", async () => {
  const health = await handleRequest(req("/health"), {});
  assert.equal(health.status, 200);
  const body = await health.json();
  assert.equal(body.ok, true); assert.equal(body.status, "healthy"); assert.equal(body.service, "APIv2");
  const version = await (await handleRequest(req("/version"), {})).json();
  assert.equal(version.version, "0.2.0");
});
test("root lists every endpoint", async () => {
  const body = await (await handleRequest(req("/"), {})).json();
  for (const p of ["/health", "/version", "/chat", "/cards"]) assert.ok(body.endpoints.includes(p), p);
});
test("cards returns a full deck and filters", async () => {
  assert.equal(buildDeck().length, 52);
  assert.equal(new Set(buildDeck().map((c) => c.id)).size, 52);
  const hearts = await (await handleRequest(req("/cards?suit=hearts&limit=5"), {})).json();
  assert.equal(hearts.total, 13); assert.equal(hearts.count, 5);
  assert.ok(hearts.cards.every((c) => c.suit === "hearts"));
  const ace = await (await handleRequest(req("/cards/ace-of-spades"), {})).json();
  assert.equal(ace.card.name, "Ace of Spades");
  assert.equal((await handleRequest(req("/cards/nope"), {})).status, 404);
});
test("chat answers locally with no provider key", async () => {
  const res = await handleRequest(req("/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "hello" }) }), {});
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.source, "local"); assert.match(body.reply, /Rowdy/);
  assert.match(localReply("help"), /cards/);
});
test("chat validates input and method", async () => {
  assert.equal((await handleRequest(req("/chat", { method: "POST", body: "{}" }), {})).status, 400);
  assert.equal((await handleRequest(req("/chat", { method: "POST", body: "not json" }), {})).status, 400);
  assert.equal((await handleRequest(req("/chat"), {})).status, 405);
  assert.equal((await handleRequest(req("/nope"), {})).status, 404);
});
test("chat uses provider key from env and falls back on failure", async () => {
  const okFetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: "Provider hello" } }] }), { status: 200, headers: { "content-type": "application/json" } });
  const body = await (await handleRequest(req("/chat", { method: "POST", body: JSON.stringify({ message: "hi" }) }), { ROWDY_AI_API_KEY: "test-key" }, okFetch)).json();
  assert.equal(body.source, "provider"); assert.equal(body.reply, "Provider hello");
  const failFetch = async () => { throw new Error("down"); };
  const fb = await (await handleRequest(req("/chat", { method: "POST", body: JSON.stringify({ message: "hi" }) }), { ROWDY_AI_API_KEY: "test-key" }, failFetch)).json();
  assert.equal(fb.source, "local-fallback"); assert.match(fb.reply, /Rowdy/);
});
test("CORS preflight and default export work", async () => {
  const pre = await worker.fetch(req("/chat", { method: "OPTIONS" }), {});
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("access-control-allow-origin"), "*");
});

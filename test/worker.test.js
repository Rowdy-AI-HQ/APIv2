import test from "node:test";
import assert from "node:assert/strict";
import worker, { buildDeck, filterCards, rulesReply } from "../cloudflare/worker.js";
const req = (path, init) => new Request("https://apiv2.areturns13.workers.dev" + path, init);
const post = (message) => req("/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message }) });

test("health and version match deployed v2.1.0", async () => {
  const health = await worker.fetch(req("/health"), {});
  assert.equal(health.status, 200);
  const body = await health.json();
  assert.equal(body.ok, true); assert.equal(body.status, "healthy");
  assert.equal(body.service, "Rowdy APIv2"); assert.equal(body.version, "2.1.0");
  assert.equal(body.aiBinding, false);
  const version = await (await worker.fetch(req("/version"), {})).json();
  assert.equal(version.version, "2.1.0");
});

test("root lists routes", async () => {
  const body = await (await worker.fetch(req("/"), {})).json();
  for (const p of ["/health", "/version", "/chat", "/cards"]) assert.ok(body.routes.includes(p), p);
});

test("cards returns a full deck and filters", async () => {
  assert.equal(buildDeck().length, 52);
  assert.equal(new Set(buildDeck().map((c) => c.id)).size, 52);
  assert.equal(filterCards(buildDeck(), { suit: "hearts" }).length, 13);
  const hearts = await (await worker.fetch(req("/cards?suit=hearts"), {})).json();
  assert.equal(hearts.count, 13);
  assert.ok(hearts.cards.every((c) => c.suit === "hearts"));
});

test("chat without AI binding is honest fallback, never fake AI", async () => {
  const res = await worker.fetch(post("What is an iPhone?"), {});
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.source, "APIv2"); assert.equal(body.ai, false);
  assert.match(body.reply, /not AI/);
  assert.match(rulesReply("help"), /cards/);
});

test("chat uses Workers AI binding when present", async () => {
  const env = { AI_MODEL: "test-model", AI: { run: async (model, input) => {
    assert.equal(model, "test-model");
    assert.match(input.messages.at(-1).content, /iPhone/);
    return { response: "An iPhone is a smartphone by Apple." };
  } } };
  const body = await (await worker.fetch(post("What is an iPhone?"), env)).json();
  assert.equal(body.ai, true); assert.equal(body.model, "test-model");
  assert.match(body.reply, /smartphone/);
});

test("chat validates input and method", async () => {
  assert.equal((await worker.fetch(req("/chat", { method: "POST", body: "{}" }), {})).status, 400);
  assert.equal((await worker.fetch(req("/chat"), {})).status, 405);
  assert.equal((await worker.fetch(req("/nope"), {})).status, 404);
});

test("CORS preflight works", async () => {
  const pre = await worker.fetch(req("/chat", { method: "OPTIONS" }), {});
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("access-control-allow-origin"), "*");
});

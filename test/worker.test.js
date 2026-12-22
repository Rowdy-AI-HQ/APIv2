import test from "node:test";
import assert from "node:assert/strict";
import worker, { buildDeck, filterCards, rulesReply } from "../cloudflare/worker.js";
const req = (path, init) => new Request("https://apiv2.areturns13.workers.dev" + path, init);
const post = (message) => req("/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message }) });

test("health and version match deployed v2.2.0", async () => {
  const health = await worker.fetch(req("/health"), {});
  assert.equal(health.status, 200);
  const body = await health.json();
  assert.equal(body.ok, true); assert.equal(body.status, "healthy");
  assert.equal(body.service, "Rowdy APIv2"); assert.equal(body.version, "2.2.0");
  assert.equal(body.aiBinding, false);
  const version = await (await worker.fetch(req("/version"), {})).json();
  assert.equal(version.version, "2.2.0");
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
  assert.equal(body.ai, true); assert.equal(body.model, "rowdy-3.0"); assert.equal(body.baseModel, "test-model"); assert.equal(body.temperature, 0.65); assert.equal(body.maxTokens, 1024);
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

test("models endpoint lists five tiers, rowdy-3.0 default", async () => {
  const body = await (await worker.fetch(req("/models"), {})).json();
  assert.equal(body.defaultModel, "rowdy-3.0");
  assert.deepEqual(body.models.map(m => m.id), ["rowdy-1.0","rowdy-1.5","rowdy-2.0","rowdy-2.5","rowdy-3.0"]);
  assert.equal(body.models.at(-1).default, true);
  assert.match(body.note, /same base Workers AI/);
});

test("each Rowdy model chat applies its system/temperature/max tokens", async () => {
  const expected = { "rowdy-1.0":[0.2,256], "rowdy-1.5":[0.4,384], "rowdy-2.0":[0.6,512], "rowdy-2.5":[0.75,768], "rowdy-3.0":[0.65,1024] };
  const systems = new Set();
  for (const [model, [temperature, maxTokens]] of Object.entries(expected)) {
    let seen;
    const env = { AI_MODEL: "base-model", AI: { run: async (base, opts) => { seen = { base, opts }; return { response: "ok from " + model }; } } };
    const res = await worker.fetch(req("/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "hello", model }) }), env);
    const body = await res.json();
    assert.equal(body.model, model); assert.equal(body.baseModel, "base-model");
    assert.equal(body.temperature, temperature); assert.equal(body.maxTokens, maxTokens);
    assert.equal(seen.opts.temperature, temperature); assert.equal(seen.opts.max_tokens, maxTokens);
    systems.add(seen.opts.messages[0].content);
  }
  assert.equal(systems.size, 5);
  const bad = await worker.fetch(req("/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "hi", model: "rowdy-9.9" }) }), {});
  assert.equal(bad.status, 400);
});

test("image generation returns a labeled AI image via Workers AI", async () => {
  let seen;
  const env = { AI: { run: async (base, opts) => { seen = { base, opts }; return { image: "aGVsbG8=" }; } } };
  const res = await worker.fetch(req("/image", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt: "a red card castle", model: "rowdy-3.0" }) }), env);
  const body = await res.json();
  assert.equal(res.status, 200); assert.equal(body.ai, true);
  assert.equal(body.label, "AI-generated image");
  assert.equal(body.model, "rowdy-3.0");
  assert.equal(body.baseModel, "@cf/black-forest-labs/flux-1-schnell");
  assert.equal(seen.opts.prompt, "a red card castle"); assert.equal(seen.opts.steps, 8);
  assert.ok(body.image.startsWith("data:image/jpeg;base64,"));
});

test("image without AI binding is honest error, never a fake image", async () => {
  const res = await worker.fetch(req("/image", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt: "a castle" }) }), {});
  assert.equal(res.status, 503);
  const body = await res.json();
  assert.equal(body.ai, false); assert.equal(body.image, undefined);
  const empty = await worker.fetch(req("/image", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({}) }), {});
  assert.equal(empty.status, 400);
});

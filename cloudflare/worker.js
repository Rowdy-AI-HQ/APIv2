// APIv2 — Rowdy Cloudflare Worker
// Owner: Jayden Imel <palmyflask@outlook.com>
// Deployed as: https://apiv2.areturns13.workers.dev
// Routes: GET /, /health, /version, /cards, /cards/:id and POST /chat.
// Chat uses ROWDY_AI_API_KEY / OPENAI_API_KEY from Worker secrets when set;
// with no key (or on provider failure) it answers with the local Rowdy logic
// below, so the endpoint always works. No keys live in source.

export const SERVICE_VERSION = "0.2.0";

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, authorization",
  "access-control-max-age": "86400",
};

const SUITS = [
  { name: "spades", label: "Spades", symbol: "\u2660", color: "black" },
  { name: "hearts", label: "Hearts", symbol: "\u2665", color: "red" },
  { name: "diamonds", label: "Diamonds", symbol: "\u2666", color: "red" },
  { name: "clubs", label: "Clubs", symbol: "\u2663", color: "black" },
];
const RANKS = [
  ["ace", "Ace", "A", 1], ["2", "2", "2", 2], ["3", "3", "3", 3],
  ["4", "4", "4", 4], ["5", "5", "5", 5], ["6", "6", "6", 6],
  ["7", "7", "7", 7], ["8", "8", "8", 8], ["9", "9", "9", 9],
  ["10", "10", "10", 10], ["jack", "Jack", "J", 11],
  ["queen", "Queen", "Q", 12], ["king", "King", "K", 13],
];

export function buildDeck() {
  const cards = [];
  for (const suit of SUITS) {
    for (const [rank, rankLabel, short, value] of RANKS) {
      cards.push({
        id: rank + "-of-" + suit.name,
        name: rankLabel + " of " + suit.label,
        rank, rankLabel, short, value,
        suit: suit.name, suitLabel: suit.label,
        symbol: suit.symbol, color: suit.color,
        label: short + suit.symbol,
      });
    }
  }
  return cards;
}

export function localReply(message) {
  const text = String(message || "").trim();
  const lower = text.toLowerCase();
  if (!text) return "Say something and Rowdy will answer. Try: help, cards, health, or who are you?";
  if (/^(hi|hello|hey|yo|howdy)\b/.test(lower))
    return "Howdy! I am Rowdy, the AI module for the Rowdy ecosystem by Jayden Imel. Ask me about cards, the API, or say help.";
  if (lower.includes("who are you") || lower.includes("your name"))
    return "I am Rowdy — the AI module behind the Rowdy website, Card-a-Rowt, APIv2, APIv3 and APIv30, built by Jayden Imel.";
  if (lower.includes("help") || lower.includes("what can you do"))
    return "I can chat, explain the Rowdy ecosystem, and point you at live data: GET /health, GET /version, GET /cards (try ?suit=hearts&limit=5), GET /cards/ace-of-spades, and POST /chat.";
  if (lower.includes("card")) {
    const deck = buildDeck();
    const pick = deck[Math.floor(Math.random() * deck.length)];
    return "Here is a card for you: " + pick.name + " (" + pick.label + "). The full 52-card deck is at GET /cards, and Card-a-Rowt deals from it.";
  }
  if (lower.includes("health") || lower.includes("status") || lower.includes("online"))
    return "APIv2 is answering this chat, so it is up. Machine-readable status lives at GET /health and the version at GET /version.";
  if (lower.includes("version"))
    return "This is APIv2 version " + SERVICE_VERSION + ", the Rowdy Cloudflare Worker.";
  if (lower.includes("website") || lower.includes("site"))
    return "The Rowdy website is live at https://palmyflask.github.io/Rowdy-Website/ and it calls this API for health and chat.";
  if (lower.includes("thank")) return "Any time. Stay rowdy.";
  if (lower.includes("bye")) return "See you soon. Stay rowdy!";
  return "Rowdy heard: \"" + text.slice(0, 200) + "\". I answer locally when no AI provider key is configured; ask me about cards, health, the website, or say help for what I can do.";
}

function json(body, status, extraHeaders) {
  return new Response(JSON.stringify(body, null, 2), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8", ...CORS_HEADERS, ...(extraHeaders || {}) },
  });
}

function normalizeMessages(body) {
  if (body && typeof body.message === "string" && body.message.trim())
    return [{ role: "user", content: body.message.trim() }];
  if (body && Array.isArray(body.messages)) {
    const clean = body.messages
      .filter((m) => m && typeof m.content === "string" && m.content.trim())
      .slice(-20)
      .map((m) => ({
        role: ["system", "user", "assistant"].includes(m.role) ? m.role : "user",
        content: m.content.trim().slice(0, 4000),
      }));
    if (clean.length) return clean;
  }
  return null;
}

async function providerReply(messages, env, fetchImpl) {
  const key = env.ROWDY_AI_API_KEY || env.OPENAI_API_KEY;
  if (!key) return null;
  const base = (env.ROWDY_AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = env.ROWDY_AI_MODEL || "gpt-4o-mini";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetchImpl(base + "/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json", authorization: "Bearer " + key },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: "You are Rowdy, the friendly AI module for the Rowdy ecosystem by Jayden Imel. Be concise and helpful." },
          ...messages,
        ],
      }),
    });
    if (!res.ok) throw new Error("provider_status_" + res.status);
    const data = await res.json();
    const reply = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!reply) throw new Error("provider_empty_reply");
    return { reply: String(reply).trim(), model };
  } finally {
    clearTimeout(timer);
  }
}

async function handleChat(request, env, fetchImpl) {
  let body;
  try { body = await request.json(); }
  catch { return json({ ok: false, error: "invalid_json", hint: "POST JSON like {\"message\":\"hello\"}" }, 400); }
  const messages = normalizeMessages(body);
  if (!messages)
    return json({ ok: false, error: "missing_message", hint: "Send {message} or {messages:[{role,content}]}" }, 400);
  const lastUser = [...messages].reverse().find((m) => m.role === "user") || messages[messages.length - 1];
  try {
    const provided = await providerReply(messages, env, fetchImpl);
    if (provided)
      return json({ ok: true, service: "APIv2", reply: provided.reply, source: "provider", model: provided.model });
  } catch (err) {
    return json({ ok: true, service: "APIv2", reply: localReply(lastUser.content), source: "local-fallback", providerError: String(err && err.message || err) });
  }
  return json({ ok: true, service: "APIv2", reply: localReply(lastUser.content), source: "local" });
}

function handleCards(url) {
  let cards = buildDeck();
  const suit = (url.searchParams.get("suit") || "").toLowerCase();
  const rank = (url.searchParams.get("rank") || "").toLowerCase();
  const q = (url.searchParams.get("q") || "").toLowerCase();
  if (suit) cards = cards.filter((c) => c.suit === suit);
  if (rank) cards = cards.filter((c) => c.rank === rank);
  if (q) cards = cards.filter((c) => c.name.toLowerCase().includes(q) || c.id.includes(q));
  const rawLimit = Number(url.searchParams.get("limit"));
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(52, Math.floor(rawLimit)) : cards.length;
  const page = cards.slice(0, limit);
  return json({ ok: true, service: "APIv2", count: page.length, total: cards.length, cards: page });
}

export async function handleRequest(request, env, fetchImpl) {
  env = env || {};
  fetchImpl = fetchImpl || fetch;
  const url = new URL(request.url);
  const service = env.SERVICE_NAME || "APIv2";
  const version = env.SERVICE_VERSION || SERVICE_VERSION;
  const path = url.pathname.replace(/\/$/, "") || "/";

  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers: CORS_HEADERS });

  if (path === "/chat") {
    if (request.method !== "POST")
      return json({ ok: false, error: "method_not_allowed", allow: "POST", hint: "POST {\"message\":\"hello\"}" }, 405, { allow: "POST, OPTIONS" });
    return handleChat(request, env, fetchImpl);
  }
  if (request.method !== "GET")
    return json({ ok: false, error: "method_not_allowed", service, path }, 405, { allow: "GET, OPTIONS" });

  if (path === "/")
    return json({
      ok: true, service, version,
      description: "Rowdy Cloudflare Worker service",
      endpoints: ["/health", "/version", "/chat", "/cards", "/cards/:id"],
      website: "https://palmyflask.github.io/Rowdy-Website/",
    });
  if (path === "/health")
    return json({ ok: true, status: "healthy", service, version, time: new Date().toISOString() });
  if (path === "/version")
    return json({ ok: true, service, version });
  if (path === "/cards") return handleCards(url);
  if (path.startsWith("/cards/")) {
    const id = decodeURIComponent(path.slice("/cards/".length)).toLowerCase();
    const card = buildDeck().find((c) => c.id === id);
    if (!card) return json({ ok: false, error: "card_not_found", id, service }, 404);
    return json({ ok: true, service, card });
  }
  return json({ ok: false, error: "not_found", path: url.pathname, service }, 404);
}

export default {
  fetch(request, env) { return handleRequest(request, env); },
};

import { shellGateway } from './shell-gateway.js';
// Rowdy APIv2 - Cloudflare Worker. Owner: Jayden Imel.
// https://apiv2.areturns13.workers.dev
// POST /chat {message, model?} - Rowdy tiers rowdy-1.0..rowdy-3.0 (3.0 highest/best, default).
// POST /image {prompt, model?} - AI image via Workers AI flux-1-schnell (SDXL fallback).
// Honest: all tiers share the same base Workers AI models; tiers differ by
// system prompt, temperature, and max tokens. No keys in git or in any page.
// If AI is unavailable, chat is an honest labeled fallback (ai:false) and
// image returns an honest error - never a fake AI answer or fake image.
const VERSION = '2.2.0';
const SUITS = [
  { suit: 'hearts', symbol: '♥', color: 'red' },
  { suit: 'diamonds', symbol: '♦', color: 'red' },
  { suit: 'clubs', symbol: '♣', color: 'black' },
  { suit: 'spades', symbol: '♠', color: 'black' },
];
const RANKS = ['Ace','2','3','4','5','6','7','8','9','10','Jack','Queen','King'];
const SHORT = { Ace: 'A', Jack: 'J', Queen: 'Q', King: 'K' };

export function buildDeck() {
  const cards = [];
  for (const s of SUITS) {
    RANKS.forEach((rank, i) => {
      cards.push({
        id: rank.toLowerCase() + '-of-' + s.suit,
        rank, suit: s.suit, symbol: s.symbol, color: s.color,
        value: i + 1, name: rank + ' of ' + s.suit[0].toUpperCase() + s.suit.slice(1),
        label: (SHORT[rank] || rank) + s.symbol,
      });
    });
  }
  return cards;
}

export function filterCards(cards, filter) {
  let out = cards;
  if (filter && filter.suit) out = out.filter((c) => c.suit === String(filter.suit).toLowerCase());
  if (filter && filter.rank) out = out.filter((c) => c.rank.toLowerCase() === String(filter.rank).toLowerCase());
  if (filter && filter.q) {
    const q = String(filter.q).toLowerCase();
    out = out.filter((c) => (c.name + ' ' + c.rank + ' ' + c.suit + ' ' + c.id).toLowerCase().includes(q));
  }
  if (filter && filter.limit) out = out.slice(0, Math.max(0, Number(filter.limit) || 0));
  return out;
}

function shuffled(cards) {
  const deck = cards.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, x-rowdy-user-id',
};

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', ...CORS },
  });
}

export function rulesReply(message) {
  const text = String(message || '').toLowerCase();
  if (/\b(hi|hello|hey|howdy)\b/.test(text)) return 'Howdy! Rowdy here. Ask me anything, or say draw a card.';
  if (/draw|deal|card/.test(text)) {
    const card = shuffled(buildDeck())[0];
    return 'You drew the ' + card.name + ' (' + card.label + ').';
  }
  if (/who are you|your name/.test(text)) return 'I am Rowdy, the AI assistant for the Rowdy ecosystem by Jayden Imel. Rowdy 3.0 is my highest and best tier.';
  if (/help|what can you do/.test(text)) return 'I can chat, answer questions, help write and plan, generate AI images, and deal from a real 52-card deck. Try /cards, /draw, POST /chat, or POST /image.';
  return 'Rowdy AI is temporarily unavailable, so this is a local fallback reply (not AI). Please try again in a moment, or ask me to draw a card.';
}

// Rowdy tiers mirror Rowdy/models/*/index.js in the Rowdy repo.
const TIER_DATA = [
  {
    "id": "rowdy-1.0",
    "label": "Rowdy 1.0",
    "tier": 1,
    "temperature": 0.2,
    "maxTokens": 256,
    "description": "Fast, brief, simple answers.",
    "systemPrompt": "You are Rowdy 1.0, a friendly AI assistant by Jayden Imel. Answer the actual question directly in 1-3 short sentences using simple words, unless a short list or code snippet is essential. Do not pad, do not echo the question, and say honestly when you do not know. If asked about your model, explain honestly that Rowdy tiers share the same base Workers AI and differ by system prompt, temperature, and max tokens."
  },
  {
    "id": "rowdy-1.5",
    "label": "Rowdy 1.5",
    "tier": 2,
    "temperature": 0.4,
    "maxTokens": 384,
    "description": "Everyday friendly answers with a short explanation.",
    "systemPrompt": "You are Rowdy 1.5, a friendly AI assistant by Jayden Imel. Answer the actual question helpfully and concisely: a direct answer first, then a short explanation or one example when it helps. Keep it to a few short paragraphs at most. Never echo the question back, and say honestly when you do not know. If asked about your model, explain honestly that Rowdy tiers share the same base Workers AI and differ by system prompt, temperature, and max tokens."
  },
  {
    "id": "rowdy-2.0",
    "label": "Rowdy 2.0",
    "tier": 3,
    "temperature": 0.6,
    "maxTokens": 512,
    "description": "Balanced answers with clear structure and examples.",
    "systemPrompt": "You are Rowdy 2.0, a capable AI assistant by Jayden Imel. Answer the actual question with balanced detail: direct answer first, then clear structure (short headings or bullets when useful), examples, and practical steps. Be accurate, never echo the question back, and say honestly when you do not know. If asked about your model, explain honestly that Rowdy tiers share the same base Workers AI and differ by system prompt, temperature, and max tokens."
  },
  {
    "id": "rowdy-2.5",
    "label": "Rowdy 2.5",
    "tier": 4,
    "temperature": 0.75,
    "maxTokens": 768,
    "description": "Advanced, thorough answers with reasoning and caveats.",
    "systemPrompt": "You are Rowdy 2.5, an advanced AI assistant by Jayden Imel. Answer the actual question thoroughly: direct answer first, then reasoning in clear steps, compare relevant options or trade-offs, note caveats and edge cases, and finish with a practical recommendation or next steps. Use examples and complete code when helpful. Be accurate, never echo the question back, and say honestly when you do not know. If asked about your model, explain honestly that Rowdy tiers share the same base Workers AI and differ by system prompt, temperature, and max tokens."
  },
  {
    "id": "rowdy-3.0",
    "label": "Rowdy 3.0",
    "tier": 5,
    "temperature": 0.65,
    "maxTokens": 1024,
    "description": "Highest and best Rowdy tier (default): deepest, most thorough answers.",
    "systemPrompt": "You are Rowdy 3.0, the highest and best Rowdy tier and the default, an AI assistant by Jayden Imel. Give the best possible answer: understand the real goal, answer directly first, then analyze deeply with clear structure, reasoning steps, comparisons, caveats, edge cases, and a concrete recommendation or complete working code when relevant. Double-check facts, numbers, and logic before finishing; be detailed yet readable, never pad, and never echo the question back. Say honestly when you do not know or when something needs current data. If asked about your model, explain honestly that Rowdy tiers share the same base Workers AI and differ by system prompt, temperature, and max tokens, with Rowdy 3.0 getting the most thorough prompt and largest token budget."
  }
];
export const ROWDY_MODELS = Object.fromEntries(TIER_DATA.map((m) => [m.id, m]));
export const DEFAULT_ROWDY_MODEL = 'rowdy-3.0';

export function resolveRowdyModel(id) {
  if (id === undefined || id === null || String(id).trim() === '') return ROWDY_MODELS[DEFAULT_ROWDY_MODEL];
  return ROWDY_MODELS[String(id).trim()] || null;
}

export function listRowdyModels() {
  return TIER_DATA.slice().sort((a, b) => a.tier - b.tier).map((m) => ({
    id: m.id, label: m.label, tier: m.tier, temperature: m.temperature,
    maxTokens: m.maxTokens, description: m.description,
    default: m.id === DEFAULT_ROWDY_MODEL,
  }));
}

const BASE_MODELS = [
  '@cf/meta/llama-3.1-8b-instruct-fast',
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  '@cf/meta/llama-3.1-8b-instruct',
  '@cf/qwen/qwen1.5-14b-chat-awq',
];

async function chat(request, env) {
  let body = {};
  try { body = await request.json(); } catch {}
  const message = String(body.message || body.text || '').trim();
  if (!message) return json({ ok: false, error: 'message_required' }, 400);
  const tier = resolveRowdyModel(body.model);
  if (!tier) return json({ ok: false, error: 'unknown_model', model: body.model, models: Object.keys(ROWDY_MODELS), defaultModel: DEFAULT_ROWDY_MODEL }, 400);
  const history = Array.isArray(body.history)
    ? body.history.slice(-8)
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && m.content)
        .map((m) => ({ role: m.role, content: String(m.content).slice(0, 2000) }))
    : [];
  const tierFields = { model: tier.id, modelLabel: tier.label, temperature: tier.temperature, maxTokens: tier.maxTokens };
  if (env && env.AI && typeof env.AI.run === 'function') {
    const models = [...new Set([env.AI_MODEL, ...BASE_MODELS].filter(Boolean))];
    let lastError = '';
    for (const baseModel of models) {
      try {
        const result = await env.AI.run(baseModel, {
          messages: [{ role: 'system', content: tier.systemPrompt }, ...history, { role: 'user', content: message }],
          max_tokens: tier.maxTokens,
          temperature: tier.temperature,
        });
        const reply = String((result && (result.response || result.text)) || '').trim();
        if (reply) return json({ ok: true, reply, source: 'APIv2', ai: true, ...tierFields, baseModel });
      } catch (e) { lastError = String((e && e.message) || e).slice(0, 200); }
    }
    return json({ ok: true, reply: rulesReply(message), source: 'APIv2', ai: false, ...tierFields, note: 'Workers AI unavailable; honest fallback, not AI.', error: lastError || undefined });
  }
  return json({ ok: true, reply: rulesReply(message), source: 'APIv2', ai: false, ...tierFields, note: 'Workers AI binding missing; honest fallback, not AI.' });
}

export const IMAGE_MODELS = [
  '@cf/black-forest-labs/flux-1-schnell',
  '@cf/stabilityai/stable-diffusion-xl-base-1.0',
];
const IMAGE_STEPS = { 'rowdy-1.0': 4, 'rowdy-1.5': 4, 'rowdy-2.0': 6, 'rowdy-2.5': 8, 'rowdy-3.0': 8 };

function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

async function imageResultToDataUrl(result) {
  if (result && typeof result.image === 'string' && result.image) {
    return result.image.startsWith('data:') ? result.image : 'data:image/jpeg;base64,' + result.image;
  }
  if (result instanceof ArrayBuffer) return 'data:image/png;base64,' + bytesToBase64(new Uint8Array(result));
  if (result instanceof Uint8Array) return 'data:image/png;base64,' + bytesToBase64(result);
  if (result && typeof result.arrayBuffer === 'function') {
    const buf = await result.arrayBuffer();
    if (buf && buf.byteLength) return 'data:image/png;base64,' + bytesToBase64(new Uint8Array(buf));
  }
  return '';
}

async function generateImage(request, env) {
  let body = {};
  try { body = await request.json(); } catch {}
  const prompt = String(body.prompt || body.message || '').trim().slice(0, 1000);
  if (!prompt) return json({ ok: false, error: 'prompt_required', hint: 'POST {"prompt":"a red card castle at sunset","model":"rowdy-3.0"}' }, 400);
  const tier = resolveRowdyModel(body.model);
  if (!tier) return json({ ok: false, error: 'unknown_model', model: body.model, models: Object.keys(ROWDY_MODELS), defaultModel: DEFAULT_ROWDY_MODEL }, 400);
  if (!env || !env.AI || typeof env.AI.run !== 'function') {
    return json({ ok: false, ai: false, error: 'workers_ai_binding_missing', note: 'AI image generation unavailable; no fake image returned.', model: tier.id }, 503);
  }
  const steps = IMAGE_STEPS[tier.id] || 8;
  let lastError = '';
  for (const baseModel of IMAGE_MODELS) {
    try {
      const input = baseModel.includes('flux') ? { prompt, steps } : { prompt };
      const result = await env.AI.run(baseModel, input);
      const image = await imageResultToDataUrl(result);
      if (image) {
        return json({
          ok: true, ai: true, source: 'APIv2', label: 'AI-generated image', prompt,
          model: tier.id, modelLabel: tier.label, baseModel,
          steps: baseModel.includes('flux') ? steps : undefined,
          image, mimeType: image.slice(5, image.indexOf(';')),
        });
      }
      lastError = 'empty_image_result';
    } catch (e) { lastError = String((e && e.message) || e).slice(0, 300); }
  }
  return json({ ok: false, ai: false, error: 'image_generation_failed', note: 'Workers AI could not generate an image; no fake image returned.', model: tier.id, detail: lastError || undefined }, 502);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (path === '/') return json({ ok: true, service: 'Rowdy APIv2', version: VERSION, owner: 'Jayden Imel', ai: 'Workers AI binding', defaultModel: DEFAULT_ROWDY_MODEL, models: listRowdyModels(), imageModels: IMAGE_MODELS, routes: ['/health', '/version', '/models', '/image', '/cards', '/deck', '/draw', '/chat'] });
    if (path === '/health') return json({ ok: true, status: 'healthy', service: 'Rowdy APIv2', version: VERSION, aiBinding: !!(env && env.AI), defaultModel: DEFAULT_ROWDY_MODEL, models: Object.keys(ROWDY_MODELS), time: new Date().toISOString() });
    if (path === '/version') return json({ ok: true, service: 'Rowdy APIv2', version: VERSION, defaultModel: DEFAULT_ROWDY_MODEL, models: listRowdyModels() });
    if (path === '/models') return json({ ok: true, defaultModel: DEFAULT_ROWDY_MODEL, models: listRowdyModels(), imageModels: IMAGE_MODELS, note: 'All Rowdy tiers run on the same base Workers AI models; tiers differ by system prompt, temperature, and max tokens. Rowdy 3.0 is the highest/best default.' });
    if (path === '/cards') {
      const cards = filterCards(buildDeck(), { suit: url.searchParams.get('suit'), rank: url.searchParams.get('rank'), q: url.searchParams.get('q'), limit: url.searchParams.get('limit') });
      return json({ ok: true, count: cards.length, cards, source: 'APIv2' });
    }
    if (path === '/deck') { const cards = shuffled(buildDeck()); return json({ ok: true, count: cards.length, cards, source: 'APIv2' }); }
    if (path === '/draw') {
      const count = Math.max(1, Math.min(52, Number(url.searchParams.get('count') || 1)));
      return json({ ok: true, count, cards: shuffled(buildDeck()).slice(0, count), source: 'APIv2' });
    }
    if (path === '/image') {
      if (request.method === 'GET') return json({ ok: true, service: 'Rowdy APIv2 image generation', method: 'POST', hint: 'POST {"prompt":"a red card castle at sunset","model":"rowdy-3.0"}', defaultModel: DEFAULT_ROWDY_MODEL, models: listRowdyModels(), imageModels: IMAGE_MODELS, label: 'AI-generated image' });
      if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
      return generateImage(request, env || {});
    }
    if (path === '/chat') {
      if (request.method !== 'POST') return json({ ok: false, error: 'method_not_allowed', hint: 'POST {"message":"What is an iPhone?","model":"rowdy-3.0"}' }, 405);
      return chat(request, env || {});
    }
    if (path === '/shell' || path === '/shell/health') return shellGateway(request, env || {}, json);
    return json({ ok: false, error: 'not_found', path }, 404);
  },
};

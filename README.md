# APIv2

**APIv2** is the Rowdy Cloudflare Worker service, owned by Jayden Imel.

**Live Worker:** https://apiv2.areturns13.workers.dev
**Health check:** https://apiv2.areturns13.workers.dev/health

## Routes

- `GET /` — service info and endpoint list
- `GET /health` — `{ ok, status: "healthy", service, version, time }`
- `GET /version` — service name and version (0.2.0)
- `POST /chat` — Rowdy chat. Send `{"message":"hello"}` or `{"messages":[{"role":"user","content":"hello"}]}`.
  Uses the `ROWDY_AI_API_KEY` / `OPENAI_API_KEY` Worker secret when set
  (optional `ROWDY_AI_BASE_URL`, `ROWDY_AI_MODEL`); otherwise, and on
  provider failure, it answers with built-in local Rowdy logic.
  Response: `{ ok, reply, source: "provider" | "local" | "local-fallback" }`
- `GET /cards` — full 52-card deck. Filters: `?suit=hearts&rank=ace&q=king&limit=5`
- `GET /cards/:id` — one card, e.g. `/cards/ace-of-spades`

All responses are JSON with CORS (`access-control-allow-origin: *`), so the
Rowdy website and Card-a-Rowt can call the API from the browser.

## Layout

- `cloudflare/worker.js` — the Worker (all routes above, exported for tests)
- `test/worker.test.js` — route, cards, chat, provider-fallback and CORS tests
- `wrangler.toml` — Wrangler configuration (Worker name `apiv2`)
- `docs/api.md` — API documentation
- `package.json` — `npm test`, `npm run dev`, `npm run deploy`

## Test

```sh
npm test
```

## Deploy

```sh
npx wrangler deploy
# optional provider key (never commit it):
npx wrangler secret put ROWDY_AI_API_KEY
```

Wrangler publishes the Worker to the `apiv2` workers.dev subdomain for the signed-in Cloudflare account. Verify with:

```sh
curl https://apiv2.areturns13.workers.dev/health
curl https://apiv2.areturns13.workers.dev/cards?suit=hearts
curl -X POST https://apiv2.areturns13.workers.dev/chat -H 'content-type: application/json' -d '{"message":"hello"}'
```

## Rowdy ecosystem

- Website: [Rowdy-Website](https://github.com/palmyflask/Rowdy-Website) · [Live site](https://palmyflask.github.io/Rowdy-Website/)
- App: [Card-a-Rowt](https://github.com/palmyflask/Card-a-Rowt)
- Cloudflare service: [APIv2](https://github.com/palmyflask/APIv2)
- Gateway: [APIv3](https://github.com/palmyflask/APIv3)
- Runner: [APIv30](https://github.com/palmyflask/APIv30)
- AI module: [Rowdy](https://github.com/palmyflask/Rowdy)

## Owner

Jayden Imel · [github.com/palmyflask](https://github.com/palmyflask) · palmyflask@outlook.com

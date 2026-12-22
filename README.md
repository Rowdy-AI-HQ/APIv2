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

- Website: [Rowdy-Website](https://github.com/Rowdy-AI-HQ/Rowdy-Website) · [Live site](https://rowdy-ai-hq.github.io/Rowdy-Website/)
- App: [Card-a-Rowt](https://github.com/Rowdy-AI-HQ/Card-a-Rowt)
- Cloudflare service: [APIv2](https://github.com/Rowdy-AI-HQ/APIv2)
- Gateway: [APIv3](https://github.com/Rowdy-AI-HQ/APIv3)
- Runner: [APIv30](https://github.com/Rowdy-AI-HQ/APIv30)
- AI module: [Rowdy](https://github.com/Rowdy-AI-HQ/Rowdy)


## Connected ecosystem (all 7 repos)

Shared config: [`config/ecosystem.json`](config/ecosystem.json) — the same ecosystem map lives in every repo.

**API flow:** Website/Card -> APIv3 -> APIv2 -> Rowdy. Rowdy-Website and Card-a-Rowt call the APIv3 gateway (`POST /chat`, `GET /health`) and fall back to APIv2 directly; APIv2 mirrors the Rowdy local logic (provider optional); APIv30 is the runner and also imports the Rowdy module directly; Rowdy-Cloudflare holds the Cloudflare deploy code/config.

- [Rowdy](https://github.com/Rowdy-AI-HQ/Rowdy) — AI module · [README](https://github.com/Rowdy-AI-HQ/Rowdy#readme) · [config](https://github.com/Rowdy-AI-HQ/Rowdy/blob/main/config/ecosystem.json)
- [Rowdy-Website](https://github.com/Rowdy-AI-HQ/Rowdy-Website) — Website · [README](https://github.com/Rowdy-AI-HQ/Rowdy-Website#readme) · [config](https://github.com/Rowdy-AI-HQ/Rowdy-Website/blob/main/config/ecosystem.json)
- [APIv30](https://github.com/Rowdy-AI-HQ/APIv30) — Runner · [README](https://github.com/Rowdy-AI-HQ/APIv30#readme) · [config](https://github.com/Rowdy-AI-HQ/APIv30/blob/main/config/ecosystem.json)
- [APIv3](https://github.com/Rowdy-AI-HQ/APIv3) — Gateway · [README](https://github.com/Rowdy-AI-HQ/APIv3#readme) · [config](https://github.com/Rowdy-AI-HQ/APIv3/blob/main/config/ecosystem.json)
- [Rowdy-Cloudflare](https://github.com/Rowdy-AI-HQ/Rowdy-Cloudflare) — Cloudflare deploy · [README](https://github.com/Rowdy-AI-HQ/Rowdy-Cloudflare#readme) · [config](https://github.com/Rowdy-AI-HQ/Rowdy-Cloudflare/blob/main/config/ecosystem.json)
- [APIv2](https://github.com/Rowdy-AI-HQ/APIv2) — API service · [README](https://github.com/Rowdy-AI-HQ/APIv2#readme) · [config](https://github.com/Rowdy-AI-HQ/APIv2/blob/main/config/ecosystem.json)
- [Card-a-Rowt](https://github.com/Rowdy-AI-HQ/Card-a-Rowt) — App · [README](https://github.com/Rowdy-AI-HQ/Card-a-Rowt#readme) · [config](https://github.com/Rowdy-AI-HQ/Card-a-Rowt/blob/main/config/ecosystem.json)

**Live / health dashboard:** [Ecosystem health](https://rowdy-ai-hq.github.io/Rowdy-Website/ecosystem.html) · [Website](https://rowdy-ai-hq.github.io/Rowdy-Website/) · [Usage dashboard](https://rowdy-usage.areturns13.workers.dev/) · [APIv3 health](https://apiv3.areturns13.workers.dev/health) · [APIv2 health](https://apiv2.areturns13.workers.dev/health) · [Website through gateway](https://apiv3.areturns13.workers.dev/site/) · [Card-a-Rowt live](https://rowdy-ai-hq.github.io/Card-a-Rowt/)

**Runner (APIv30):** `npm install && node src/index.js all` (also `gateway`, `health`, `chat "hello"`, `serve --port 3001`). **Cloudflare deploy:** from [Rowdy-Cloudflare](https://github.com/Rowdy-AI-HQ/Rowdy-Cloudflare) (`docs/DEPLOY.md`) or `npx wrangler deploy` in APIv2/APIv3, then verify `/health`.

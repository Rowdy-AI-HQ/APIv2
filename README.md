# APIv2

**APIv2** is the Rowdy Cloudflare Worker service, owned by Jayden Imel.

**Live Worker:** https://apiv2.areturns13.workers.dev
**Health check:** https://apiv2.areturns13.workers.dev/health

## Layout

- `cloudflare/worker.js` — the Worker (routes: `/`, `/health`, `/version`)
- `wrangler.toml` — Wrangler configuration (Worker name `apiv2`)
- `docs/api.md` — API documentation

## Deploy

```sh
npx wrangler deploy
```

Wrangler publishes the Worker to the `apiv2` workers.dev subdomain for the signed-in Cloudflare account. Verify with:

```sh
curl https://apiv2.areturns13.workers.dev/health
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

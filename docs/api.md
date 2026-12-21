# APIv2 API

Base URL: https://apiv2.areturns13.workers.dev

All responses are JSON and include CORS headers for browser clients.

## Endpoints

### GET /

Service information and the list of endpoints.

### GET /health

Health check. Returns `ok: true`, `status: "healthy"`, the service name and version, and the current time.

```sh
curl https://apiv2.areturns13.workers.dev/health
```

### GET /version

Returns the service name and version.

Unknown paths return `404` with `error: "not_found"`. Non-GET methods return `405`.

# Cadillac Futures

A responsive perpetual-futures market terminal prototype. The first milestone is **read-only** and uses public OKX market-data endpoints.

## Current scope
- Live public tickers for selected USDT-margined perpetual contracts.
- Candlestick history with selectable intervals.
- Responsive market overview and terminal layout.
- Disabled order ticket placeholder.

## Not enabled
- Exchange account connection.
- API key entry or storage.
- Order placement, cancellation, leverage changes, or withdrawals.
- Portfolio and position data.

Never put exchange secrets in frontend code or commit them to this repository. Before enabling execution, implement server-side credential storage, least-privilege API keys with withdrawals disabled, explicit order confirmation, margin and risk checks, rate limits, audit logs, and an emergency kill switch.

## Development
```bash
npm install
npm run dev
```

## Production build
```bash
npm run build
```

For Cloudflare Pages, use build command `npm run build` and output directory `dist`.

## Market data
The app reads public market endpoints from OKX. Availability and browser access depend on the exchange API and network conditions. This project is an informational prototype, not investment advice or an offer to trade.

## Secure OKX account API (read-only milestone)

Cloudflare Pages Functions under `functions/api/exchange/` provide authenticated, server-side account reads. Exchange credentials are never sent to the browser.

### Required Cloudflare Pages secrets

In **Workers & Pages → cadillac-5dv → Settings → Variables and Secrets → Production**, add these as encrypted secrets (not plain-text variables):

- `CADILLAC_ACCESS_TOKEN`: a long, random access token used by the private CADILLAC API.
- `OKX_API_KEY`: OKX API key.
- `OKX_API_SECRET`: OKX API secret.
- `OKX_API_PASSPHRASE`: OKX API passphrase.

Create the OKX key with **Read** permission only for this milestone, bind it to the Cloudflare egress IP strategy if available, and keep withdrawals disabled. Never paste these values into ChatGPT, GitHub, frontend code, or a public issue. Configure Preview secrets separately only if you intentionally test there.

### Private endpoints

All endpoints require `Authorization: Bearer <CADILLAC_ACCESS_TOKEN>` and return `Cache-Control: no-store`:

- `GET /api/exchange/status` — reports whether server-side credentials are configured. Live trading is deliberately disabled.
- `GET /api/exchange/account` — reads the OKX account balance.
- `GET /api/exchange/positions` — reads current OKX positions.

These endpoints are a read-only integration foundation. There is **no live order placement or cancellation endpoint yet**. Do not grant Trade permission to the API key until order validation, explicit confirmation, risk limits, idempotency, audit logging, rate limiting, and an emergency kill switch are implemented and tested. The browser UI is not yet connected to these private endpoints.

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
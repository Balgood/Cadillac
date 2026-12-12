# Cranked

Cranked is a browser-based on-chain wallet workspace for Base, with token discovery, address analysis, and guided token-launch flows.

## Current capabilities

- **Discover:** browse and search Clanker tokens on Base (chain ID 8453), including token and market information returned by the Clanker API.
- **Analyze:** inspect a Base wallet or contract address, ETH balance, and standard ERC-20 token metadata where available.
- **Wallet connection:** authenticate and connect through Privy. The app supports Base and Robinhood Chain (chain ID 4663).
- **Token launches:** prepare and simulate launches through the supported Clanker and Pons V2 integrations. A launch requires a connected wallet, network checks, simulation, and explicit wallet approval. Pons launches also depend on the factory being enabled and the wallet being allowlisted.

Some interface sections (including native swap, claim tracking, and command-agent actions) are marked as coming soon and should not be treated as available production features.

## Stack

- React 18
- Vite 6
- Privy authentication and embedded wallets
- viem
- Clanker SDK
- Cloudflare Pages Functions for token discovery and Base address analysis

## Development

Requirements: Node.js and npm.

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

Cloudflare Pages settings:

- Build command: `npm run build`
- Build output directory: `dist`

The Pages Functions in `functions/api/` provide:
- `GET /api/tokens` — token discovery/search backed by Clanker.
- `POST /api/analyze` — Base address and contract analysis.

## Safety notes

On-chain launches and other wallet actions are consequential and may spend funds or create irreversible transactions. Always verify the selected network, token details, fees, transaction simulation, and wallet prompt before signing. Never share a seed phrase or private key with the app or anyone else.

# Clanktune

Clanktune is an onchain music launchpad on Base. It brings music communities, token discovery, wallet tools, and creator-led token launches into one place.

## Current capabilities

- **Discover:** browse and search Clanker tokens on Base (chain ID 8453), including token and market information returned by the Clanker API.
- **Analyze:** inspect a Base wallet or contract address, ETH balance, and standard ERC-20 token metadata where available.
- **Wallet connection:** authenticate and connect through Privy. The app supports Base and Robinhood Chain (chain ID 4663).
- **Token launches:** launch tokens through Clanker V5 on Base. A launch requires a connected wallet and explicit wallet approval.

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

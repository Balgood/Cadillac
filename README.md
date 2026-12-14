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
- Cloudflare Pages Functions for token discovery, Base address analysis, and secure artwork uploads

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
- `POST /api/upload-image` — secure token artwork upload to ImageKit.

## ImageKit artwork uploads

The Launch Token gallery picker uploads selected JPG or PNG artwork to ImageKit through a server-side Cloudflare Pages Function. The ImageKit private key is never exposed to the browser.

One-time setup:

1. Open the Cloudflare Pages project `cadillac-5dv`.
2. Go to **Settings → Variables and Secrets**.
3. Add a secret named `IMAGEKIT_PRIVATE_KEY` and paste the Private Key from ImageKit.
4. Save the setting and redeploy the Pages project.

The ImageKit Public Key and URL Endpoint are not required by this server-side upload endpoint. Do not put the Private Key in frontend code, GitHub, or chat.

The upload endpoint accepts JPG and PNG files up to 1 MB and returns the resulting public ImageKit URL for token metadata.

## Safety notes

On-chain launches and other wallet actions are consequential and may spend funds or create irreversible transactions. Always verify the selected network, token details, fees, transaction simulation, and wallet prompt before signing. Never share a seed phrase or private key with the app or anyone else.


## AI Music Studio (ACE-Step)

The /studio page provides a Clanktune interface for original text-to-music generation. The model runs separately from Cloudflare Pages; Pages Functions proxy requests so the GPU service secret stays server-side.

Configure these Cloudflare Pages secrets/variables after deploying the GPU service:

- ACESTEP_API_URL — base URL of your reachable ACE-Step API service, without a trailing slash.
- ACESTEP_API_KEY — optional, only if API-key authentication is enabled on that service.\n- MUSIC_KV — create a Cloudflare KV namespace and bind it to this Pages project with the binding name MUSIC_KV. It stores hashed network-address counters for a soft limit of 3 generations per day.

The service must expose ACE-Step POST /release_task and POST /query_result endpoints. The API enforces a soft daily cap of 3 generation requests per network address using the MUSIC_KV binding; Cloudflare KV is eventually consistent, so this is an abuse-control limit rather than a billing-grade quota. The UI uses the Turbo model, one result per request, and a 60–180 second duration range. Keep the GPU service private or protected with an API key; do not expose its credentials in browser code.

**Free-model note:** ACE-Step is open source, but GPU hosting is not automatically free. Until a compatible GPU service is running and ACESTEP_API_URL is configured, the page will explain that generation is unavailable rather than simulate a song.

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



## Clanktune Rhythm

The /studio page is now Clanktune Rhythm, a browser-based five-lane rhythm game inspired by classic music arcade games.

- Plays the original Clanktune soundtrack at /audio/clanktune-featured.mp3.
- Five playable lanes support keyboard controls (D, F, Space, J, K) and touch controls on mobile.
- Includes Easy, Normal, Hard, and Expert chart densities, timing judgments, score, combo, best combo, and accuracy.
- Runs in the browser with no AI music generation service, GPU endpoint, API key, or generation quota.

The chart is a built-in rhythm pattern synchronized to the selected soundtrack. Use music that Clanktune owns or has permission to distribute.


## Clanktune launch archive

The `/launched` page lists confirmed Clanker V5 launches made through the Clanktune Launch Studio. Each successful Base launch is checked against its transaction receipt and the Clanker V5 factory before it is recorded. Song title, artist, and the audio player URL are stored in the archive record; the token's on-chain description does not include the audio URL or uploaded filename.

### One-time Cloudflare setup

The public archive uses Cloudflare Workers KV:

1. In Cloudflare, open **Workers & Pages → KV** and create a namespace named `CLANKTUNE_LAUNCHES`.
2. Open the Clanktune Pages project, then **Settings → Functions → KV namespace bindings**.
3. Add a binding with variable name `CLANKTUNE_LAUNCHES` and select the namespace you created.
4. Save the setting and redeploy the Pages project.

Without this binding, launches still complete on Base, but the global archive cannot persist new records and the `/launched` page will show a setup message. Existing tokens are not modified by this change.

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

The /studio page provides original text-to-music generation through the official ACE-Step v1.5 Hugging Face Space. The Space exposes an asynchronous REST API: POST /v1/music/generate, GET /v1/jobs/{job_id}, and GET /v1/audio. Cloudflare Pages Functions proxy requests.

The default upstream is https://ace-music-ace-step-v1-5.hf.space. Set ACESTEP_API_URL only when replacing it with another compatible ACE-Step REST API base URL. ACESTEP_API_KEY is optional and only needed if the chosen endpoint requires authentication. Do not expose credentials in browser code.

Bind a Cloudflare KV namespace to this Pages project with the binding name MUSIC_KV. It stores hashed network-address counters for a soft limit of 3 generation requests per day per network address. Cloudflare KV is eventually consistent, so this is an abuse-control limit rather than a billing-grade quota.

The integration uses the Turbo model, one result per request, MP3 output, and a 10–180 second duration range. The public Hugging Face Space runs on ZeroGPU and may be queued, unavailable, or subject to daily usage limits. Free access is not guaranteed to be always-on or unlimited. The generation API reports upstream errors instead of simulating completed audio.


### Cloudflare Pages binding

The AI Music Studio requires a Cloudflare Pages Functions KV namespace binding with the variable name `MUSIC_KV`. Bind it to the `MUSIC_KV` namespace in the Pages project settings, then redeploy the project.

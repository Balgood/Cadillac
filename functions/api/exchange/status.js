import { authorized, json } from './_auth.js';

export async function onRequestGet({ request, env }) {
  if (!authorized(request, env)) return json({ ok: false, error: 'Unauthorized' }, 401);
  const credentialsReady = Boolean(env.OKX_API_KEY && env.OKX_API_SECRET && env.OKX_API_PASSPHRASE);
  return json({
    ok: true,
    provider: 'OKX',
    credentialsConfigured: credentialsReady,
    tradingEnabled: false,
    mode: 'READ_ONLY_SETUP',
    message: credentialsReady
      ? 'Credentials are configured. Trading remains disabled until live-order safeguards are completed.'
      : 'Add OKX API credentials as Cloudflare Pages secrets. Use a trade-only key with withdrawals disabled.'
  });
}

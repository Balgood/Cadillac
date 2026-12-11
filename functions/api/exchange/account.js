import { authorized, json, signedOKX } from './_auth.js';

export async function onRequestGet({ request, env }) {
  if (!authorized(request, env)) return json({ ok: false, error: 'Unauthorized' }, 401);
  try {
    const data = await signedOKX(env, 'GET', '/api/v5/account/balance');
    const account = data[0] || {};
    return json({ ok: true, account });
  } catch (error) {
    return json({ ok: false, error: error instanceof Error ? error.message : 'Exchange request failed.' }, 502);
  }
}

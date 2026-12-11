import { authorized, json, signedOKX } from './_auth.js';

export async function onRequestGet({ request, env }) {
  if (!authorized(request, env)) return json({ ok: false, error: 'Unauthorized' }, 401);
  try {
    const data = await signedOKX(env, 'GET', '/api/v5/account/positions');
    return json({ ok: true, positions: data });
  } catch (error) {
    return json({ ok: false, error: error instanceof Error ? error.message : 'Exchange request failed.' }, 502);
  }
}

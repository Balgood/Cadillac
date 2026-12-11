const encoder = new TextEncoder();

function equalSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const aa = encoder.encode(a), bb = encoder.encode(b);
  if (aa.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < aa.length; i++) diff |= aa[i] ^ bb[i];
  return diff === 0;
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

export function authorized(request, env) {
  const expected = env.CADILLAC_ACCESS_TOKEN;
  const supplied = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  return equalSecret(supplied, expected);
}

export async function signedOKX(env, method, requestPath, body = '') {
  if (!env.OKX_API_KEY || !env.OKX_API_SECRET || !env.OKX_API_PASSPHRASE) {
    throw new Error('Exchange credentials are not configured.');
  }
  const timestamp = new Date().toISOString();
  const prehash = timestamp + method.toUpperCase() + requestPath + body;
  const key = await crypto.subtle.importKey('raw', encoder.encode(env.OKX_API_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(prehash));
  const sign = btoa(String.fromCharCode(...new Uint8Array(signature)));
  const response = await fetch('https://www.okx.com' + requestPath, {
    method,
    headers: {
      'OK-ACCESS-KEY': env.OKX_API_KEY,
      'OK-ACCESS-SIGN': sign,
      'OK-ACCESS-TIMESTAMP': timestamp,
      'OK-ACCESS-PASSPHRASE': env.OKX_API_PASSPHRASE,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: method.toUpperCase() === 'GET' ? undefined : body
  });
  const payload = await response.json();
  if (!response.ok || payload.code !== '0') throw new Error(payload.msg || 'Exchange request failed.');
  return payload.data ?? [];
}

const BASE = 'https://www.clanker.world';

async function requestJson(path) {
  const response = await fetch(BASE + path, {
    headers: { accept: 'application/json', 'user-agent': 'Cadillac-Base-Market/1.1' },
    cf: { cacheTtl: 15, cacheEverything: true }
  });
  const body = await response.text();
  if (!response.ok) {
    const hint = body.slice(0, 240).replace(/\s+/g, ' ');
    throw new Error('HTTP ' + response.status + (hint ? ': ' + hint : ''));
  }
  try { return JSON.parse(body); }
  catch { throw new Error('Clanker returned non-JSON data'); }
}

function findTokenArray(value, depth = 0) {
  if (Array.isArray(value)) return value.length && value.every(item => item && typeof item === 'object') ? value : null;
  if (!value || typeof value !== 'object' || depth > 5) return null;
  for (const key of ['tokens', 'results', 'items', 'data']) {
    if (key in value) {
      const found = findTokenArray(value[key], depth + 1);
      if (found) return found;
    }
  }
  for (const child of Object.values(value)) {
    if (child && typeof child === 'object') {
      const found = findTokenArray(child, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

export async function onRequest() {
  // The documented public endpoints accept chainId as a decimal value.
  const attempts = [
    '/api/tokens/trending?chainId=8453',
    '/api/tokens?chainId=8453'
  ];
  const errors = [];
  for (const path of attempts) {
    try {
      const payload = await requestJson(path);
      const rows = findTokenArray(payload);
      if (!rows?.length) {
        errors.push(path + ': no token array found in response');
        continue;
      }
      return Response.json({
        tokens: rows,
        source: path.includes('/trending') ? 'Clanker Trending' : 'Clanker Token List',
        chainId: 8453
      }, {
        headers: {
          'Cache-Control': 'public, max-age=15, s-maxage=15',
          'Access-Control-Allow-Origin': '*'
        }
      });
    } catch (error) {
      errors.push(path + ': ' + (error?.message || 'request failed'));
    }
  }
  return Response.json({
    error: 'Clanker market data is temporarily unavailable.',
    details: errors
  }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
}

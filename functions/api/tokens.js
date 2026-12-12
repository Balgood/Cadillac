const BASE = 'https://www.clanker.world';

async function requestJson(path) {
  const response = await fetch(BASE + path, {
    headers: {
      'accept': 'application/json',
      'user-agent': 'Cadillac-Base-Market/1.0'
    },
    cf: { cacheTtl: 15, cacheEverything: true }
  });
  if (!response.ok) throw new Error('Clanker API returned HTTP ' + response.status);
  const data = await response.json();
  return data;
}

export async function onRequest() {
  const attempts = [
    '/api/tokens/trending?chainId=8453',
    '/api/tokens?chainId=8453&includeMarket=true&sortBy=deployed-at&limit=30'
  ];
  const errors = [];
  for (const path of attempts) {
    try {
      const payload = await requestJson(path);
      const rows = Array.isArray(payload) ? payload :
        payload?.tokens || payload?.data?.tokens || payload?.data?.data?.tokens ||
        payload?.data || payload?.results || payload?.items || [];
      if (!Array.isArray(rows)) throw new Error('Unexpected response format');
      if (!rows.length) {
        errors.push(path + ': empty result');
        continue;
      }
      return Response.json({ tokens: rows, source: path.includes('/trending') ? 'Clanker Trending' : 'Clanker Token List', chainId: 8453 }, {
        headers: { 'Cache-Control': 'public, max-age=15, s-maxage=15', 'Access-Control-Allow-Origin': '*' }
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

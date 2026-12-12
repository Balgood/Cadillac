const BASE = 'https://www.clanker.world';

async function requestJson(path) {
  const response = await fetch(BASE + path, {
    headers: { accept: 'application/json', 'user-agent': 'Cadillac-Base-Market/1.2' },
    cf: { cacheTtl: 15, cacheEverything: true }
  });
  const body = await response.text();
  if (!response.ok) {
    const hint = body.slice(0, 180).replace(/\\s+/g, ' ');
    throw new Error('HTTP ' + response.status + (hint ? ': ' + hint : ''));
  }
  try { return JSON.parse(body); }
  catch { throw new Error('Clanker returned non-JSON data'); }
}

function isTokenRecord(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  const token = item.token && typeof item.token === 'object' ? item.token : {};
  const pool = item.pool && typeof item.pool === 'object' ? item.pool : {};
  const address = item.tokenAddress || item.address || token.address || token.tokenAddress || item.contractAddress;
  const identity = item.name || item.symbol || token.name || token.symbol;
  const poolAddress = item.poolAddress || pool.address || pool.poolAddress;
  return Boolean(address || (identity && poolAddress));
}

function findTokenRows(value, depth = 0, seen = new Set()) {
  if (!value || typeof value !== 'object' || depth > 7 || seen.has(value)) return null;
  seen.add(value);
  if (Array.isArray(value)) {
    const rows = value.filter(isTokenRecord);
    return rows.length && rows.length >= Math.ceil(value.length * 0.5) ? rows : null;
  }
  // Prefer named token collections before walking arbitrary nested objects.
  for (const key of ['tokens', 'results', 'items', 'data']) {
    if (value[key] && typeof value[key] === 'object') {
      const rows = findTokenRows(value[key], depth + 1, seen);
      if (rows) return rows;
    }
  }
  for (const child of Object.values(value)) {
    if (child && typeof child === 'object') {
      const rows = findTokenRows(child, depth + 1, seen);
      if (rows) return rows;
    }
  }
  return null;
}

function shapeOf(value) {
  if (Array.isArray(value)) return { type: 'array', length: value.length, firstItemKeys: value[0] && typeof value[0] === 'object' ? Object.keys(value[0]).slice(0, 20) : [] };
  if (!value || typeof value !== 'object') return { type: typeof value };
  return { type: 'object', keys: Object.keys(value).slice(0, 30), nested: Object.fromEntries(Object.entries(value).filter(([,v]) => v && typeof v === 'object').slice(0, 8).map(([k,v]) => [k, Array.isArray(v) ? { type: 'array', length: v.length, firstItemKeys: v[0] && typeof v[0] === 'object' ? Object.keys(v[0]).slice(0, 16) : [] } : { type: 'object', keys: Object.keys(v).slice(0, 16) }])) };
}

export async function onRequest() {
  const attempts = [
    '/api/tokens/trending?chainId=8453',
    '/api/tokens?chainId=8453'
  ];
  const errors = [];
  for (const path of attempts) {
    try {
      const payload = await requestJson(path);
      const rows = findTokenRows(payload);
      if (!rows?.length) {
        errors.push({ endpoint: path, reason: 'No token records found; ignored non-token arrays.', responseShape: shapeOf(payload) });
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
      errors.push({ endpoint: path, reason: error?.message || 'request failed' });
    }
  }
  return Response.json({
    error: 'Clanker did not return a recognizable Base token list.',
    details: errors
  }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
}

const BASE = 'https://www.clanker.world';

async function requestJson(path) {
  const response = await fetch(BASE + path, {
    headers: { accept: 'application/json', 'user-agent': 'Cadillac-Base-Market/1.3' },
    cf: { cacheTtl: 15, cacheEverything: true }
  });
  const body = await response.text();
  if (!response.ok) {
    const hint = body.slice(0, 180).replace(/\s+/g, ' ');
    throw new Error('HTTP ' + response.status + (hint ? ': ' + hint : ''));
  }
  try { return JSON.parse(body); }
  catch { throw new Error('Clanker returned non-JSON data'); }
}

function isTokenRecord(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  const attrs = item.attributes && typeof item.attributes === 'object' ? item.attributes : {};
  const address = item.contract_address || item.contractAddress || item.token_address ||
    item.tokenAddress || item.address || attrs.contract_address || attrs.address;
  const name = item.name || attrs.name;
  const symbol = item.symbol || attrs.symbol;
  return Boolean(address && (name || symbol));
}

function extractTokenRows(payload) {
  // Clanker's token-list endpoint returns JSON:API-style data records.
  if (Array.isArray(payload?.data)) {
    const rows = payload.data.filter(isTokenRecord);
    if (rows.length) return rows;
  }
  // Trending uses JSON:API relationship records and an address-keyed token map.
  if (Array.isArray(payload?.trending)) {
    const tokenMap = payload.tokens && typeof payload.tokens === 'object' ? payload.tokens : {};
    const rows = payload.trending.map((entry) => {
      const attrs = entry?.attributes || {};
      const rel = entry?.relationships?.token?.data || entry?.relationships?.clanker?.data;
      const relatedId = rel?.id || entry?.id;
      const mapped = relatedId ? (tokenMap[relatedId] || tokenMap[String(relatedId).toLowerCase()]) : null;
      return mapped ? { ...mapped, ...attrs } : { ...attrs, id: entry?.id };
    }).filter(isTokenRecord);
    if (rows.length) return rows;
  }
  // Compatibility with older/alternate Clanker response envelopes.
  for (const candidate of [payload?.tokens, payload?.results, payload?.items, payload?.data?.tokens]) {
    if (Array.isArray(candidate)) {
      const rows = candidate.filter(isTokenRecord);
      if (rows.length) return rows;
    }
  }
  return [];
}

function shapeOf(value) {
  if (Array.isArray(value)) return { type: 'array', length: value.length, firstItemKeys: value[0] && typeof value[0] === 'object' ? Object.keys(value[0]).slice(0, 20) : [] };
  if (!value || typeof value !== 'object') return { type: typeof value };
  return {
    type: 'object',
    keys: Object.keys(value).slice(0, 30),
    dataFirstItemKeys: Array.isArray(value.data) && value.data[0] ? Object.keys(value.data[0]).slice(0, 24) : [],
    trendingFirstItemKeys: Array.isArray(value.trending) && value.trending[0] ? Object.keys(value.trending[0]).slice(0, 20) : [],
    tokenMapKeys: value.tokens && !Array.isArray(value.tokens) && typeof value.tokens === 'object' ? Object.keys(value.tokens).slice(0, 8) : []
  };
}

export async function onRequest({ request }) {
  const incoming = new URL(request.url);
  const q = (incoming.searchParams.get('q') || '').trim().slice(0, 64);
  const cursor = incoming.searchParams.get('cursor');
  const limit = Math.min(60, Math.max(1, Number(incoming.searchParams.get('limit') || 30) || 30));
  const params = new URLSearchParams({ chainId: '8453', limit: String(limit) });
  if (q) params.set('q', q);
  if (cursor) params.set('cursor', cursor);
  const attempts = q || cursor
    ? [{ path: '/api/tokens?' + params.toString(), source: q ? 'Clanker Token Search' : 'Clanker Token List' }]
    : [
        { path: '/api/tokens?' + params.toString(), source: 'Clanker Token List' },
        { path: '/api/tokens/trending?chainId=8453', source: 'Clanker Trending' }
      ];
  const errors = [];
  for (const attempt of attempts) {
    try {
      const payload = await requestJson(attempt.path);
      const rows = extractTokenRows(payload);
      if (!rows.length) {
        errors.push({ endpoint: attempt.path, reason: 'No token records found in the documented response collections.', responseShape: shapeOf(payload) });
        continue;
      }
      return Response.json({
        tokens: rows,
        source: attempt.source,
        chainId: 8453,
        total: payload.total ?? rows.length,
        cursor: payload.cursor ?? payload.nextCursor ?? payload.next_cursor ?? null
      }, {
        headers: {
          'Cache-Control': 'public, max-age=15, s-maxage=15',
          'Access-Control-Allow-Origin': '*'
        }
      });
    } catch (error) {
      errors.push({ endpoint: attempt.path, reason: error?.message || 'request failed' });
    }
  }
  return Response.json({
    error: 'Clanker did not return a recognizable Base token list.',
    details: errors
  }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
}

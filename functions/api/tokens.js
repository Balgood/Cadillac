const BASE = 'https://www.clanker.world';

async function requestJson(path, isSearch = false) {
  let response;
  let body = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    response = await fetch(BASE + path, {
      headers: { accept: 'application/json', 'user-agent': 'ClankTune/1.0' },
      cf: { cacheTtl: isSearch ? 2 : 15, cacheEverything: true }
    });
    body = await response.text();
    if (response.ok) break;
    const retryable = [429, 502, 503, 504].includes(response.status);
    if (!retryable || attempt === 2) {
      const error = new Error('Clanker HTTP ' + response.status + (body ? ': ' + body.slice(0, 140).replaceAll('\n', ' ') : ''));
      error.status = response.status;
      error.retryAfter = response.headers.get('Retry-After');
      throw error;
    }
    const waitSeconds = Math.min(8, Math.max(1, Number(response.headers.get('Retry-After')) || (attempt === 0 ? 2 : 4)));
    await new Promise(resolve => setTimeout(resolve, waitSeconds * 1000));
  }
  try { return JSON.parse(body); }
  catch { throw new Error('Clanker returned non-JSON data'); }
}

function flattenRecord(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
  const attrs = item.attributes && typeof item.attributes === 'object' ? item.attributes : {};
  const metadata = item.metadata || attrs.metadata || {};
  return {
    ...item,
    ...attrs,
    ...(metadata && typeof metadata === 'object' ? { metadata } : {}),
    ...(item.id && !item.address && !item.contract_address ? { recordId: item.id } : {})
  };
}

function tokenAddress(item) {
  const attrs = item?.attributes || {};
  const token = item?.token || attrs.token || {};
  return item?.contract_address || item?.contractAddress || item?.token_address ||
    item?.tokenAddress || item?.address || attrs.contract_address || attrs.contractAddress ||
    attrs.token_address || attrs.tokenAddress || attrs.address || token.address ||
    item?.relationships?.token?.data?.id || null;
}

function isTokenRecord(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
  const attrs = item.attributes && typeof item.attributes === 'object' ? item.attributes : {};
  const address = tokenAddress(item);
  const name = item.name || attrs.name || item.token?.name;
  const symbol = item.symbol || attrs.symbol || item.token?.symbol;
  return Boolean(address && (name || symbol));
}

function extractTokenRows(payload) {
  if (Array.isArray(payload?.data)) {
    return payload.data.map(flattenRecord).filter(isTokenRecord);
  }
  if (Array.isArray(payload?.trending)) {
    // Current Clanker response keys token records by the lowercase pool address
    // stored in each trending pool's attributes.address (not by entry.id).
    const tokenMap = payload.tokens && typeof payload.tokens === 'object' ? payload.tokens : {};
    const rows = payload.trending.map((entry) => {
      const attrs = entry?.attributes && typeof entry.attributes === 'object' ? entry.attributes : {};
      const rel = entry?.relationships?.token?.data || entry?.relationships?.clanker?.data;
      const poolAddress = attrs.address || attrs.pool_address || attrs.poolAddress;
      const relatedId = rel?.id || entry?.id;
      const mapped = (poolAddress && (tokenMap[String(poolAddress).toLowerCase()] || tokenMap[poolAddress])) ||
        (relatedId && (tokenMap[relatedId] || tokenMap[String(relatedId).toLowerCase()])) || null;
      if (!mapped) return null;
      const token = flattenRecord(mapped);
      return {
        ...token,
        poolAddress: poolAddress || token.poolAddress || token.pool_address,
        marketData: attrs,
        trendingData: attrs
      };
    }).filter(isTokenRecord);
    if (rows.length) return rows;
  }
  for (const candidate of [payload?.tokens, payload?.results, payload?.items, payload?.data?.tokens]) {
    if (Array.isArray(candidate)) {
      const rows = candidate.map(flattenRecord).filter(isTokenRecord);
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

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return Response.json({ error: 'Method not allowed.' }, { status: 405, headers: { Allow: 'GET', 'Cache-Control': 'no-store' } });
  const incoming = new URL(request.url);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (env.API_RATE_LIMITER && !(await env.API_RATE_LIMITER.limit({ key: 'tokens:' + ip })).success) {
    return Response.json({ error: 'Too many token requests. Please try again later.' }, { status: 429, headers: { 'Cache-Control': 'no-store' } });
  }
  const q = (incoming.searchParams.get('q') || '').trim().slice(0, 64);
  const cursor = (incoming.searchParams.get('cursor') || '').slice(0, 512);
  const topView = incoming.searchParams.get('view') === 'top' && !q;
  const limit = Math.min(60, Math.max(1, Number(incoming.searchParams.get('limit') || 20) || 20));
  const params = new URLSearchParams({ chainId: '8453', limit: String(limit), includeMarket: 'true' });
  if (q) params.set('q', q);
  if (cursor) params.set('cursor', cursor);
  const attempts = topView
    ? [{ path: '/api/tokens/trending?chainId=8453&includeMarket=true', source: 'Clanker Trending' }]
    : q || cursor
    ? [{ path: '/api/tokens?' + params.toString(), source: q ? 'Clanker Token Search' : 'Clanker Token List' }]
    : [
        { path: '/api/tokens?' + params.toString(), source: 'Clanker Token List' },
        { path: '/api/tokens/trending?chainId=8453', source: 'Clanker Trending' }
      ];
  const errors = [];
  for (const attempt of attempts) {
    try {
      const payload = await requestJson(attempt.path, Boolean(q));
      let rows = extractTokenRows(payload);
      if (topView && rows.length) {
        rows = await Promise.all(rows.slice(0, 6).map(async (token) => {
          const address = tokenAddress(token);
          if (!address) return token;
          try {
            const market = await requestJson('/api/tokens/' + encodeURIComponent(address) + '/market?chainId=8453');
            const marketRaw = market?.data ?? market;
            const marketRecord = Array.isArray(marketRaw) ? (marketRaw[0] || {}) : marketRaw;
            const marketAttrs = marketRecord?.attributes && typeof marketRecord.attributes === 'object' ? marketRecord.attributes : {};
            const marketNested = marketRecord?.marketData || marketRecord?.market_data || marketRecord?.market || marketRecord?.pool_market_data || {};
            const m = { ...(marketRecord || {}), ...marketAttrs, ...(marketNested || {}) };
            const tokenMetadata = token?.metadata || token?.token?.metadata || {};
            const tokenImage = token?.imageUrl || token?.image_url || token?.img_url || token?.logoUrl || token?.logo_url || tokenMetadata?.image || tokenMetadata?.imageUrl || token?.token?.imageUrl || token?.token?.image;
            return { ...token, ...(tokenImage ? { imageUrl: tokenImage } : {}), marketData: m, ...m };
          } catch { return token; }
        }));
      }
      if (env.CLANKTUNE_LAUNCHES && rows.length) {
        rows = await Promise.all(rows.map(async (token) => {
          const address = tokenAddress(token);
          if (!address) return token;
          try {
            const archive = await env.CLANKTUNE_LAUNCHES.get('token:' + address.toLowerCase(), 'json');
            return archive ? { ...token, audioUrl: archive.audioUrl || '', trackTitle: archive.trackTitle || '', artist: archive.artist || '', clanktuneLaunch: true } : token;
          } catch { return token; }
        }));
      }
      if (!rows.length && !Array.isArray(payload?.data)) {
        errors.push({ endpoint: attempt.path, reason: 'Clanker returned an unrecognized token response.', responseShape: shapeOf(payload) });
        continue;
      }
      return Response.json({
        tokens: rows,
        source: attempt.source,
        view: topView ? 'top' : undefined,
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
      errors.push({ endpoint: attempt.path, reason: 'Upstream token service unavailable', status: error?.status || null, retryAfter: error?.retryAfter || null });
    }
  }
  return Response.json({
    error: 'Clanker did not return a recognizable Base token list.',
    details: errors
  }, { status: errors.some(item => item.status === 503) ? 503 : errors.some(item => item.status === 429) ? 429 : 502, headers: { 'Cache-Control': 'no-store', ...(errors.find(item => item.retryAfter)?.retryAfter ? { 'Retry-After': errors.find(item => item.retryAfter).retryAfter } : {}) } });
}

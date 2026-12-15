const RPC_URL = 'https://mainnet.base.org';
const MAX_BODY_BYTES = 2048;
const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;

function jsonError(message, status) {
  return Response.json({ error: message }, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
  });
}

async function rpc(method, params) {
  const response = await fetch(RPC_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
  });
  if (!response.ok) throw new Error('Base RPC request failed');
  const payload = await response.json();
  if (payload.error || payload.result === undefined) throw new Error('Base RPC request failed');
  return payload.result;
}

function decodeString(hex) {
  if (!hex || hex === '0x') return null;
  const data = hex.slice(2);
  if (data.length < 64) return null;
  const offset = Number.parseInt(data.slice(0, 64), 16) * 2;
  if (!Number.isFinite(offset) || offset + 64 > data.length) {
    const raw = data.slice(0, 64).replace(/00+$/, '');
    try { return decodeURIComponent(raw.replace(/(..)/g, '%$1')); } catch { return null; }
  }
  const length = Number.parseInt(data.slice(offset, offset + 64), 16);
  if (!Number.isFinite(length) || length < 0 || length > 1024) return null;
  const raw = data.slice(offset + 64, offset + 64 + length * 2);
  try { return decodeURIComponent(raw.replace(/(..)/g, '%$1')); } catch { return null; }
}

function formatUnits(raw, decimals) {
  if (raw === null || raw === undefined || decimals === null || decimals < 0 || decimals > 255) return null;
  const value = BigInt(raw);
  const base = 10n ** BigInt(decimals);
  const whole = value / base;
  const fraction = (value % base).toString().padStart(decimals, '0').slice(0, 6).replace(/0+$/, '');
  return fraction ? whole.toLocaleString('en-US') + '.' + fraction : whole.toLocaleString('en-US');
}

async function tokenCall(address, selector) {
  try { return await rpc('eth_call', [{ to: address, data: selector }, 'latest']); }
  catch { return null; }
}

async function marketSnapshot(address) {
  try {
    const response = await fetch('https://api.dexscreener.com/latest/dex/tokens/' + address, {
      headers: { accept: 'application/json' }
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const pairs = Array.isArray(payload?.pairs) ? payload.pairs : [];
    const pair = pairs
      .filter(item => item?.chainId === 'base' && item?.baseToken?.address?.toLowerCase() === address.toLowerCase())
      .sort((a, b) => Number(b?.liquidity?.usd || 0) - Number(a?.liquidity?.usd || 0))[0];
    if (!pair) return null;
    const numeric = value => {
      const number = Number(value);
      return Number.isFinite(number) ? number : null;
    };
    return {
      priceUsd: numeric(pair.priceUsd),
      liquidityUsd: numeric(pair.liquidity?.usd),
      volume24hUsd: numeric(pair.volume?.h24),
      marketCapUsd: numeric(pair.marketCap ?? pair.fdv),
      fdvUsd: numeric(pair.fdv),
      change24h: numeric(pair.priceChange?.h24),
      pairAddress: pair.pairAddress || null,
      dexId: pair.dexId || null,
      url: pair.url || null,
      updatedAt: new Date().toISOString()
    };
  } catch {
    return null;
  }
}

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return jsonError('Method not allowed.', 405);
  try {
    const length = Number(request.headers.get('content-length') || 0);
    if (length > MAX_BODY_BYTES) return jsonError('Request body is too large.', 413);
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (env.API_RATE_LIMITER && !(await env.API_RATE_LIMITER.limit({ key: 'analyze:' + ip })).success) {
      return jsonError('Too many analysis requests. Please try again later.', 429);
    }
    const contentType = request.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) return jsonError('Content-Type must be application/json.', 415);
    const bodyText = await request.text();
    if (new TextEncoder().encode(bodyText).length > MAX_BODY_BYTES) return jsonError('Request body is too large.', 413);
    const body = JSON.parse(bodyText);
    const address = String(body?.address || '').trim();
    if (!ADDRESS_RE.test(address)) return jsonError('Enter a valid 0x address.', 400);

    const [balanceHex, code, transactionCountHex] = await Promise.all([
      rpc('eth_getBalance', [address, 'latest']),
      rpc('eth_getCode', [address, 'latest']),
      rpc('eth_getTransactionCount', [address, 'latest'])
    ]);
    const isContract = code !== '0x' && code.length > 2;
    const result = {
      address,
      type: isContract ? 'contract' : 'wallet',
      balanceEth: Number(BigInt(balanceHex)) / 1e18,
      transactionCount: Number(BigInt(transactionCountHex)),
      network: 'Base',
      blockExplorer: 'https://basescan.org/address/' + address
    };

    if (isContract) {
      const [nameHex, symbolHex, decimalsHex, supplyHex, market] = await Promise.all([
        tokenCall(address, '0x06fdde03'),
        tokenCall(address, '0x95d89b41'),
        tokenCall(address, '0x313ce567'),
        tokenCall(address, '0x18160ddd'),
        marketSnapshot(address)
      ]);
      const parsedDecimals = decimalsHex && decimalsHex !== '0x' ? Number(BigInt(decimalsHex)) : null;
      const decimals = Number.isInteger(parsedDecimals) && parsedDecimals >= 0 && parsedDecimals <= 255 ? parsedDecimals : null;
      result.contract = { bytecodeBytes: Math.max(0, (code.length - 2) / 2) };
      result.token = {
        name: decodeString(nameHex),
        symbol: decodeString(symbolHex),
        decimals,
        totalSupply: supplyHex && supplyHex !== '0x' && decimals !== null ? formatUnits(BigInt(supplyHex), decimals) : null,
        market
      };
    }
    return Response.json(result, {
      headers: { 'Cache-Control': 'public, max-age=15, s-maxage=15', 'X-Content-Type-Options': 'nosniff' }
    });
  } catch {
    return jsonError('Unable to analyze this Base address right now. Please retry in a moment.', 502);
  }
}

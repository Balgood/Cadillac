const RPC_URL = 'https://mainnet.base.org';
const MAX_BODY_BYTES = 2048;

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
  if (payload.error) throw new Error('Base RPC request failed');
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

async function tokenCall(address, selector) {
  try { return await rpc('eth_call', [{ to: address, data: selector }, 'latest']); }
  catch { return null; }
}

export async function onRequestPost({ request, env }) {
  try {
    const length = Number(request.headers.get('content-length') || 0);
    if (length > MAX_BODY_BYTES) return jsonError('Request body is too large.', 413);
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (env.API_RATE_LIMITER && !(await env.API_RATE_LIMITER.limit({ key: 'analyze:' + ip })).success) {
      return jsonError('Too many analysis requests. Please try again later.', 429);
    }
    const contentType = request.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) return jsonError('Content-Type must be application/json.', 415);
    const body = await request.json();
    const address = String(body?.address || '').trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(address)) return jsonError('Enter a valid 0x address.', 400);

    const [balanceHex, code] = await Promise.all([
      rpc('eth_getBalance', [address, 'latest']),
      rpc('eth_getCode', [address, 'latest'])
    ]);
    const balance = Number(BigInt(balanceHex)) / 1e18;
    const isContract = code !== '0x' && code.length > 2;
    const result = {
      address,
      type: isContract ? 'contract' : 'wallet',
      balanceEth: balance,
      network: 'Base',
      blockExplorer: 'https://basescan.org/address/' + address
    };

    if (isContract) {
      const [nameHex, symbolHex, decimalsHex, supplyHex] = await Promise.all([
        tokenCall(address, '0x06fdde03'),
        tokenCall(address, '0x95d89b41'),
        tokenCall(address, '0x313ce567'),
        tokenCall(address, '0x18160ddd')
      ]);
      const decimals = decimalsHex && decimalsHex !== '0x' ? Number(BigInt(decimalsHex)) : null;
      result.token = {
        name: decodeString(nameHex),
        symbol: decodeString(symbolHex),
        decimals,
        totalSupply: supplyHex && supplyHex !== '0x' && decimals !== null && decimals <= 255
          ? (Number(BigInt(supplyHex)) / (10 ** decimals)).toLocaleString('en-US', { maximumFractionDigits: 4 })
          : null
      };
    }
    return Response.json(result, {
      headers: { 'Cache-Control': 'public, max-age=15, s-maxage=15', 'X-Content-Type-Options': 'nosniff' }
    });
  } catch {
    return jsonError('Unable to analyze this Base address right now.', 502);
  }
}

export async function onRequest({ request }) {
  if (request.method !== 'POST') return jsonError('Method not allowed.', 405);
  return jsonError('Method not allowed.', 405);
}

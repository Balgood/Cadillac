const FACTORY = '0x572e88d3cd7f23e4241eb6cedd96667271bf09a0';
const RPC = 'https://mainnet.base.org';
const ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const HASH_RE = /^0x[a-fA-F0-9]{64}$/;
function fail(message, status = 400) {
  return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}
async function rpc(method, params) {
  const response = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.error || payload.result === undefined) throw new Error('Base RPC could not verify the launch transaction.');
  return payload.result;
}
export async function onRequestGet({ request, env }) {
  if (!env.CLANKTUNE_LAUNCHES) return fail('Launch archive storage is not configured yet. Add the CLANKTUNE_LAUNCHES KV binding in Cloudflare Pages.', 503);
  try {
    const url = new URL(request.url);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 60) || 60));
    const listed = await env.CLANKTUNE_LAUNCHES.list({ prefix: 'token:', limit, cursor: url.searchParams.get('cursor') || undefined });
    const values = await Promise.all(listed.keys.map(key => env.CLANKTUNE_LAUNCHES.get(key.name, 'json')));
    const launches = values.filter(Boolean).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return Response.json({ launches, cursor: listed.list_complete ? null : listed.cursor }, { headers: { 'Cache-Control': 'public, max-age=15, s-maxage=15' } });
  } catch {
    return fail('Unable to read the Clanktune launch archive. Please try again.', 502);
  }
}
export async function onRequestPost({ request, env }) {
  if (!env.CLANKTUNE_LAUNCHES) return fail('Launch archive storage is not configured yet. Add the CLANKTUNE_LAUNCHES KV binding in Cloudflare Pages.', 503);
  if (request.headers.get('content-length') && Number(request.headers.get('content-length')) > 12000) return fail('Launch record is too large.', 413);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (env.API_RATE_LIMITER && !(await env.API_RATE_LIMITER.limit({ key: 'launch-archive:' + ip })).success) return fail('Too many launch archive requests. Please try again later.', 429);
  let body;
  try { body = await request.json(); } catch { return fail('Invalid JSON request.'); }
  const address = String(body.address || '');
  const txHash = String(body.txHash || '');
  const creator = String(body.creator || '');
  const name = String(body.name || '').trim().slice(0, 64);
  const symbol = String(body.symbol || '').trim().toUpperCase().slice(0, 16);
  if (!ADDRESS_RE.test(address) || !HASH_RE.test(txHash) || !ADDRESS_RE.test(creator) || !name || !/^[A-Z0-9]{2,16}$/.test(symbol)) return fail('Token launch details are incomplete or invalid.');
  try {
    const receipt = await rpc('eth_getTransactionReceipt', [txHash]);
    if (!receipt || receipt.status !== '0x1') return fail('The Base transaction is not confirmed successfully.', 409);
    if (String(receipt.from || '').toLowerCase() !== creator.toLowerCase()) return fail('The launch wallet does not match the transaction sender.', 403);
    // Clanker factory transactions may emit the launch details through nested
    // contracts. Verify the factory as the direct destination, then verify that
    // the submitted token contract emitted a standard mint (Transfer from zero).
    const factoryCall = String(receipt.to || '').toLowerCase() === FACTORY;
    const transferTopic = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
    const zeroAddressTopic = '0x' + '0'.repeat(64);
    const tokenMintLog = (receipt.logs || []).some(log =>
      String(log.address || '').toLowerCase() === address.toLowerCase() &&
      String((log.topics || [])[0] || '').toLowerCase() === transferTopic &&
      String((log.topics || [])[1] || '').toLowerCase() === zeroAddressTopic
    );
    if (!factoryCall || !tokenMintLog) return fail('The transaction could not be verified as a Clanker token launch for this token address.', 403);
    const code = await rpc('eth_getCode', [address, 'latest']);
    if (!code || code === '0x') return fail('The launched token contract could not be verified on Base.', 409);
    const audioUrl = typeof body.audioUrl === 'string' && /^https:\/\/ik\.imagekit\.io\/balezyvlcy\/clanktune\/music\//i.test(body.audioUrl) ? body.audioUrl.slice(0, 2048) : '';
    const image = typeof body.image === 'string' && /^https:\/\//i.test(body.image) ? body.image.slice(0, 2048) : '';
    const record = {
      address, txHash, creator, name, symbol, image,
      description: 'Launched via Clanktune — The Onchain Music Launchpad.',
      trackTitle: String(body.trackTitle || '').trim().slice(0, 64),
      artist: String(body.artist || '').trim().slice(0, 64),
      audioUrl, createdAt: new Date().toISOString(), chainId: 8453
    };
    await env.CLANKTUNE_LAUNCHES.put('token:' + address.toLowerCase(), JSON.stringify(record));
    return Response.json({ success: true, launch: record }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return fail('Could not verify or save this launch. The transaction may still be indexing; try again shortly.', 502);
  }
}

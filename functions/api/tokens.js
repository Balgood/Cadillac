export async function onRequest() {
  const url = new URL('https://www.clanker.world/api/tokens/trending?chainId=8453');
  try {
    const upstream = await fetch(url.toString(), {
      headers: { 'accept': 'application/json' },
      cf: { cacheTtl: 20, cacheEverything: true }
    });
    if (!upstream.ok) {
      return Response.json({ error: 'Clanker market data unavailable' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    }
    const body = await upstream.text();
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=20, s-maxage=20',
        'Access-Control-Allow-Origin': '*'
      }
    });
  } catch {
    return Response.json({ error: 'Unable to reach Clanker API' }, { status: 502 });
  }
}
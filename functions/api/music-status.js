export async function onRequestPost({ request, env }) {
  try {
    const base = String(env.ACESTEP_API_URL || '').trim().replace(/\/$/, '');
    if (!base) return Response.json({ error: 'AI music engine is not configured.' }, { status: 503 });
    const body = await request.json();
    const taskId = String(body.taskId || '').trim();
    if (!/^[a-zA-Z0-9_-]{8,100}$/.test(taskId)) return Response.json({ error: 'Invalid generation task ID.' }, { status: 400 });
    const headers = { 'Content-Type': 'application/json' };
    if (env.ACESTEP_API_KEY) headers.Authorization = 'Bearer ' + env.ACESTEP_API_KEY;
    const upstream = await fetch(base + '/query_result', { method: 'POST', headers, body: JSON.stringify({ task_id_list: [taskId] }) });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok || (result.code && result.code !== 200)) return Response.json({ error: result.error || 'Could not query ACE-Step task.' }, { status: upstream.status >= 400 ? upstream.status : 502 });
    const item = Array.isArray(result.data) ? result.data.find(row => row.task_id === taskId) || result.data[0] : null;
    if (!item) return Response.json({ status: 'queued', progress: 12 });
    let details = item.result;
    if (typeof details === 'string') { try { details = JSON.parse(details); } catch { details = []; } }
    const entry = Array.isArray(details) ? details[0] : details;
    const state = Number(item.status ?? entry?.status ?? 0);
    if (state === 2) return Response.json({ status: 'failed', error: entry?.error || 'The music model could not complete this generation.' });
    if (state !== 1 || !entry?.file) return Response.json({ status: 'processing', progress: 30 });
    return Response.json({ status: 'succeeded', progress: 100, audioUrl: new URL(entry.file, base).toString() });
  } catch (error) { return Response.json({ error: error?.message || 'Could not read music generation status.' }, { status: 500 }); }
}

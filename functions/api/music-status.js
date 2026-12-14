const DEFAULT_ACESTEP_URL = 'https://ace-music-ace-step-v1-5.hf.space';

async function readUpstream(response) {
  const raw = await response.text().catch(() => '');
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch {}
  return { raw, data };
}

export async function onRequestPost({ request, env }) {
  try {
    const base = String(env.ACESTEP_API_URL || DEFAULT_ACESTEP_URL).trim().replace(/\/$/, '');
    const body = await request.json();
    const taskId = String(body.taskId || '').trim();
    if (!/^[a-zA-Z0-9_-]{8,100}$/.test(taskId)) return Response.json({ error: 'Invalid generation task ID.' }, { status: 400 });
    const headers = {};
    if (env.ACESTEP_API_KEY) headers.Authorization = 'Bearer ' + env.ACESTEP_API_KEY;
    const endpoint = base + '/v1/jobs/' + encodeURIComponent(taskId);
    const upstream = await fetch(endpoint, { headers });
    const { raw, data } = await readUpstream(upstream);
    if (!upstream.ok) {
      const detail = data.detail || data.error || raw.slice(0, 500) || 'No response body';
      return Response.json({
        error: 'ACE-Step status endpoint returned HTTP ' + upstream.status + '. ' + String(detail),
        diagnostic: { endpoint, method: 'GET', upstreamStatus: upstream.status }
      }, { status: 502 });
    }
    if (data.status === 'failed') return Response.json({ status: 'failed', error: data.error || 'The music model could not complete this generation.' });
    if (data.status !== 'succeeded') return Response.json({ status: data.status === 'running' ? 'processing' : 'queued', progress: data.status === 'running' ? 45 : 12, queuePosition: data.queue_position ?? null, etaSeconds: data.eta_seconds ?? null });
    const audioPath = data.result?.first_audio_path || data.result?.audio_paths?.[0];
    if (!audioPath) return Response.json({ status: 'failed', error: 'ACE-Step finished but did not return an audio file.' });
    const audioUrl = /^https?:\/\//i.test(audioPath) ? audioPath : new URL(audioPath, base).toString();
    return Response.json({ status: 'succeeded', progress: 100, audioUrl, metadata: data.result?.metas || null });
  } catch (error) {
    return Response.json({ error: error?.message || 'Could not read music generation status.' }, { status: 500 });
  }
}

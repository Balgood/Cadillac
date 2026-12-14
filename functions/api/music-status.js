const DEFAULT_ACESTEP_URL = 'https://ace-music-ace-step-v1-5.hf.space';

export async function onRequestPost({ request, env }) {
  try {
    const base = String(env.ACESTEP_API_URL || DEFAULT_ACESTEP_URL).trim().replace(/\/$/, '');
    const body = await request.json();
    const taskId = String(body.taskId || '').trim();
    if (!/^[a-zA-Z0-9_-]{8,100}$/.test(taskId)) return Response.json({ error: 'Invalid generation task ID.' }, { status: 400 });
    const headers = {};
    if (env.ACESTEP_API_KEY) headers.Authorization = 'Bearer ' + env.ACESTEP_API_KEY;
    const upstream = await fetch(base + '/v1/jobs/' + encodeURIComponent(taskId), { headers });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return Response.json({ error: result.detail || result.error || 'Could not query ACE-Step task.' }, { status: upstream.status >= 400 ? upstream.status : 502 });
    if (result.status === 'failed') return Response.json({ status: 'failed', error: result.error || 'The music model could not complete this generation.' });
    if (result.status !== 'succeeded') return Response.json({ status: result.status === 'running' ? 'processing' : 'queued', progress: result.status === 'running' ? 45 : 12, queuePosition: result.queue_position ?? null, etaSeconds: result.eta_seconds ?? null });
    const audioPath = result.result?.first_audio_path || result.result?.audio_paths?.[0];
    if (!audioPath) return Response.json({ status: 'failed', error: 'ACE-Step finished but did not return an audio file.' });
    const audioUrl = /^https?:\/\//i.test(audioPath) ? audioPath : new URL(audioPath, base).toString();
    return Response.json({ status: 'succeeded', progress: 100, audioUrl, metadata: result.result?.metas || null });
  } catch (error) {
    return Response.json({ error: error?.message || 'Could not read music generation status.' }, { status: 500 });
  }
}

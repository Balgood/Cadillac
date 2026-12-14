const DEFAULT_ACESTEP_URL = 'https://ace-music-ace-step-v1-5.hf.space';

export async function onRequestPost({ request, env }) {
  try {
    const base = String(env.ACESTEP_API_URL || DEFAULT_ACESTEP_URL).trim().replace(/\/$/, '');
    if (!env.MUSIC_KV) return Response.json({ error: 'Free generation quota is not configured yet. Bind a Cloudflare KV namespace named MUSIC_KV.' }, { status: 503 });
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip));
    const ipKey = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    const quotaKey = 'music-daily:' + ipKey + ':' + new Date().toISOString().slice(0, 10);
    const used = Number(await env.MUSIC_KV.get(quotaKey) || 0);
    if (used >= 3) return Response.json({ error: 'Daily free limit reached: 3 generations per day per network address. Try again tomorrow.' }, { status: 429 });
    const body = await request.json();
    const prompt = String(body.prompt || '').trim().slice(0, 512);
    const lyrics = String(body.lyrics || '').slice(0, 4096);
    const duration = Math.min(180, Math.max(10, Number(body.duration) || 90));
    if (prompt.length < 12) return Response.json({ error: 'Please provide a more detailed music prompt.' }, { status: 400 });
    const payload = {
      caption: prompt,
      lyrics: body.instrumental ? '[Instrumental]' : lyrics,
      task_type: 'text2music',
      audio_format: 'mp3',
      audio_duration: duration,
      model: 'acestep-v15-turbo',
      inference_steps: 8,
      batch_size: 1,
      thinking: true,
      use_random_seed: true
    };
    const headers = { 'Content-Type': 'application/json' };
    if (env.ACESTEP_API_KEY) headers.Authorization = 'Bearer ' + env.ACESTEP_API_KEY;
    const upstream = await fetch(base + '/v1/music/generate', { method: 'POST', headers, body: JSON.stringify(payload) });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok || !result.job_id) return Response.json({ error: result.detail || result.error || 'ACE-Step could not accept the generation request.' }, { status: upstream.status >= 400 ? upstream.status : 502 });
    await env.MUSIC_KV.put(quotaKey, String(used + 1), { expirationTtl: 172800 });
    return Response.json({ taskId: result.job_id, status: result.status || 'queued', queuePosition: result.queue_position ?? null, remainingToday: 2 - used });
  } catch (error) {
    return Response.json({ error: error?.message || 'Could not start music generation.' }, { status: 500 });
  }
}

const DEFAULT_ACESTEP_URL = 'https://ace-music-ace-step-v1-5.hf.space';

function errorText(value) {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const nested = value.message || value.detail || value.error || value.msg;
    if (nested) return errorText(nested);
    try { return JSON.stringify(value); } catch {}
  }
  return '';
}

async function readJson(response) {
  const raw = await response.text().catch(() => '');
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch {}
  return { raw, data };
}

export async function onRequestPost({ request, env }) {
  try {
    const base = String(env.ACESTEP_API_URL || DEFAULT_ACESTEP_URL).trim().replace(/\/$/, '');
    if (!env.MUSIC_KV) return Response.json({ error: 'Free generation quota is not configured yet. Bind the MUSIC_KV namespace in Cloudflare Pages.' }, { status: 503 });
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
      caption: prompt, prompt, lyrics: body.instrumental ? '[Instrumental]' : lyrics,
      task_type: 'text2music', audio_format: 'mp3', audio_duration: duration,
      model: 'acestep-v15-turbo', inference_steps: 8, batch_size: 1,
      thinking: true, use_random_seed: true
    };
    const headers = { 'Content-Type': 'application/json' };
    if (env.ACESTEP_API_KEY) headers.Authorization = 'Bearer ' + env.ACESTEP_API_KEY;

    let upstream = await fetch(base + '/v1/music/generate', { method: 'POST', headers, body: JSON.stringify(payload) });
    let parsed = await readJson(upstream);
    let taskId = parsed.data.job_id || parsed.data.data?.job_id;
    let status = parsed.data.status || parsed.data.data?.status || 'queued';
    let legacy = false;

    // Some ACE-Step Space deployments expose the native API rather than the newer /v1/music routes.
    if (upstream.status === 405 || (upstream.ok && !taskId)) {
      upstream = await fetch(base + '/release_task', { method: 'POST', headers, body: JSON.stringify(payload) });
      parsed = await readJson(upstream);
      const envelope = parsed.data;
      const result = envelope.data || envelope;
      taskId = result.task_id || result.taskId;
      status = result.status ?? 'queued';
      legacy = true;
    }

    if (!upstream.ok || !taskId) {
      const detail = errorText(parsed.data.detail || parsed.data.error || parsed.data.message || parsed.data.data?.error) || parsed.raw.slice(0, 500) || 'No response body';
      return Response.json({ error: 'ACE-Step rejected the request (HTTP ' + upstream.status + '): ' + detail }, { status: 502 });
    }
    await env.MUSIC_KV.put(quotaKey, String(used + 1), { expirationTtl: 172800 });
    return Response.json({
      taskId: (legacy ? 'legacy:' : '') + taskId,
      status: typeof status === 'number' ? (status === 1 ? 'succeeded' : 'queued') : status,
      queuePosition: parsed.data.queue_position ?? parsed.data.data?.queue_position ?? null,
      remainingToday: 2 - used
    });
  } catch (error) {
    return Response.json({ error: error?.message || 'Could not start music generation.' }, { status: 500 });
  }
}

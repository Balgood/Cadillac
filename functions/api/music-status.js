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
    const body = await request.json();
    const suppliedId = String(body.taskId || '').trim();
    const legacy = suppliedId.startsWith('legacy:');
    const taskId = legacy ? suppliedId.slice(7) : suppliedId;
    if (!/^[a-zA-Z0-9_-]{8,100}$/.test(taskId)) return Response.json({ error: 'Invalid generation task ID.' }, { status: 400 });
    const headers = {};
    if (env.ACESTEP_API_KEY) headers.Authorization = 'Bearer ' + env.ACESTEP_API_KEY;

    if (legacy) {
      const upstream = await fetch(base + '/query_result', {
        method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ task_id_list: [taskId] })
      });
      const parsed = await readJson(upstream);
      const envelope = parsed.data;
      if (!upstream.ok || envelope.error) {
        return Response.json({ error: 'ACE-Step status query failed: ' + (errorText(envelope.error || envelope.detail) || parsed.raw.slice(0, 400)) }, { status: 502 });
      }
      const item = (envelope.data || envelope)[0];
      if (!item) return Response.json({ status: 'queued', progress: 12 });
      if (Number(item.status) === 2) return Response.json({ status: 'failed', error: errorText(item.error) || 'The music model could not complete this generation.' });
      if (Number(item.status) !== 1) return Response.json({ status: 'processing', progress: 45 });
      let result = item.result;
      if (typeof result === 'string') { try { result = JSON.parse(result); } catch { result = []; } }
      const audioFile = Array.isArray(result) ? result[0]?.file : result?.file;
      if (!audioFile) return Response.json({ status: 'failed', error: 'ACE-Step completed but did not return an audio file.' });
      return Response.json({ status: 'succeeded', progress: 100, audioUrl: /^https?:\/\//i.test(audioFile) ? audioFile : new URL(audioFile, base).toString(), metadata: (Array.isArray(result) ? result[0]?.metas : result?.metas) || null });
    }

    const endpoint = base + '/v1/jobs/' + encodeURIComponent(taskId);
    const upstream = await fetch(endpoint, { headers });
    const parsed = await readJson(upstream);
    const data = parsed.data;
    if (!upstream.ok) {
      const detail = errorText(data.detail || data.error) || parsed.raw.slice(0, 500) || 'No response body';
      return Response.json({ error: 'ACE-Step status endpoint returned HTTP ' + upstream.status + '. ' + detail }, { status: 502 });
    }
    if (data.status === 'failed') return Response.json({ status: 'failed', error: errorText(data.error) || 'The music model could not complete this generation.' });
    if (data.status !== 'succeeded') return Response.json({ status: data.status === 'running' ? 'processing' : 'queued', progress: data.status === 'running' ? 45 : 12, queuePosition: data.queue_position ?? null, etaSeconds: data.eta_seconds ?? null });
    const audioPath = data.result?.first_audio_path || data.result?.audio_paths?.[0];
    if (!audioPath) return Response.json({ status: 'failed', error: 'ACE-Step finished but did not return an audio file.' });
    const audioUrl = /^https?:\/\//i.test(audioPath) ? audioPath : new URL(audioPath, base).toString();
    return Response.json({ status: 'succeeded', progress: 100, audioUrl, metadata: data.result?.metas || null });
  } catch (error) {
    return Response.json({ error: error?.message || 'Could not read music generation status.' }, { status: 500 });
  }
}

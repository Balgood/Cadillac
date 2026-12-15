const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const AUDIO_TYPES = new Set(['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/flac', 'audio/x-flac', 'application/octet-stream']);

function jsonError(message, status) {
  return Response.json({ error: message }, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
  });
}

function validAudio(bytes, extension) {
  if (extension === 'mp3') return bytes.length >= 3 && (
    (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) ||
    (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
  );
  if (extension === 'wav') return bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WAVE';
  if (extension === 'flac') return bytes.length >= 4 &&
    String.fromCharCode(...bytes.slice(0, 4)) === 'fLaC';
  return false;
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.IMAGEKIT_PRIVATE_KEY) return jsonError('Song uploads are temporarily unavailable.', 503);
    const length = Number(request.headers.get('content-length') || 0);
    if (length > MAX_UPLOAD_BYTES + 64 * 1024) return jsonError('Audio file must be 15 MB or smaller.', 413);
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (env.API_RATE_LIMITER && !(await env.API_RATE_LIMITER.limit({ key: 'song-upload:' + ip })).success) {
      return jsonError('Too many upload attempts. Please try again later.', 429);
    }
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return jsonError('Choose an audio file first.', 400);
    if (file.size < 1 || file.size > MAX_UPLOAD_BYTES) return jsonError('Audio file must be between 1 byte and 15 MB.', 413);
    const filename = (file.name || 'track.mp3').replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 100);
    const extension = (filename.split('.').pop() || '').toLowerCase();
    if (!['mp3', 'wav', 'flac'].includes(extension) || !AUDIO_TYPES.has(file.type || 'application/octet-stream')) {
      return jsonError('Only MP3, WAV, and FLAC audio files are supported.', 415);
    }
    const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (!validAudio(header, extension)) return jsonError('The selected file does not appear to be a valid audio file.', 415);

    const uploadForm = new FormData();
    uploadForm.append('file', file, filename);
    uploadForm.append('fileName', filename);
    uploadForm.append('folder', '/clanktune/music');
    uploadForm.append('useUniqueFileName', 'true');
    const credentials = btoa(env.IMAGEKIT_PRIVATE_KEY + ':');
    const response = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + credentials },
      body: uploadForm
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.url) return jsonError('Audio hosting could not complete the upload. Please try again.', 502);
    return Response.json({ url: result.url, fileName: filename, size: file.size, mimeType: file.type }, {
      headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
    });
  } catch {
    return jsonError('Song upload failed. Please try again.', 400);
  }
}

export async function onRequest({ request }) {
  if (request.method !== 'POST') return jsonError('Method not allowed.', 405);
  return jsonError('Method not allowed.', 405);
}

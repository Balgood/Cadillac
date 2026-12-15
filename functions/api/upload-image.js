const MAX_UPLOAD_BYTES = 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png']);

async function rateLimit(env, key) {
  // Optional Cloudflare Rate Limiting binding. Configure API_RATE_LIMITER in Pages.
  if (!env.API_RATE_LIMITER) return true;
  const result = await env.API_RATE_LIMITER.limit({ key });
  return result.success;
}

function jsonError(message, status) {
  return Response.json({ error: message }, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
  });
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.IMAGEKIT_PRIVATE_KEY) {
      return jsonError('Artwork uploads are temporarily unavailable.', 503);
    }
    const length = Number(request.headers.get('content-length') || 0);
    if (length > MAX_UPLOAD_BYTES + 64 * 1024) {
      return jsonError('Artwork must be 1 MB or smaller.', 413);
    }
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!(await rateLimit(env, 'upload:' + ip))) {
      return jsonError('Too many upload attempts. Please try again later.', 429);
    }
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return jsonError('Choose an image file first.', 400);
    if (file.size < 1 || file.size > MAX_UPLOAD_BYTES) {
      return jsonError('Artwork must be between 1 byte and 1 MB.', 413);
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return jsonError('Only JPG and PNG artwork is supported.', 415);
    }
    const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const isPng = bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a;
    if ((file.type === 'image/jpeg' && !isJpeg) || (file.type === 'image/png' && !isPng)) {
      return jsonError('The selected file is not a valid JPG or PNG image.', 415);
    }

    const safeName = (file.name || 'clanktune-artwork').replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80);
    const uploadForm = new FormData();
    uploadForm.append('file', file, safeName);
    uploadForm.append('fileName', safeName);
    uploadForm.append('folder', '/clanktune/token-artwork');
    uploadForm.append('useUniqueFileName', 'true');

    const credentials = btoa(env.IMAGEKIT_PRIVATE_KEY + ':');
    const response = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + credentials },
      body: uploadForm
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.url) {
      return jsonError('Image hosting could not complete the upload. Please try again.', 502);
    }
    return Response.json({ url: result.url }, {
      headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
    });
  } catch {
    return jsonError('Artwork upload failed. Please try again.', 400);
  }
}

export async function onRequest({ request }) {
  if (request.method !== 'POST') return jsonError('Method not allowed.', 405);
  return jsonError('Method not allowed.', 405);
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.ARTWORK_BUCKET || !env.ARTWORK_PUBLIC_URL) {
      return Response.json({
        error: 'Artwork storage is not configured yet. Connect a Cloudflare R2 bucket as ARTWORK_BUCKET and set ARTWORK_PUBLIC_URL.'
      }, { status: 503 });
    }

    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return Response.json({ error: 'Choose an image file first.' }, { status: 400 });
    }
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      return Response.json({ error: 'Only JPG and PNG artwork is supported.' }, { status: 415 });
    }
    if (file.size > 1024 * 1024) {
      return Response.json({ error: 'Artwork must be 1 MB or smaller.' }, { status: 413 });
    }

    const extension = file.type === 'image/png' ? 'png' : 'jpg';
    const key = 'token-artwork/' + crypto.randomUUID() + '.' + extension;
    await env.ARTWORK_BUCKET.put(key, file.stream(), {
      httpMetadata: {
        contentType: file.type,
        cacheControl: 'public, max-age=31536000, immutable'
      },
      customMetadata: { source: 'Clanktune token launch artwork' }
    });

    const baseUrl = String(env.ARTWORK_PUBLIC_URL).replace(/\/+$/, '');
    return Response.json({ url: baseUrl + '/' + key });
  } catch (error) {
    return Response.json({ error: error?.message || 'Artwork upload failed.' }, { status: 500 });
  }
}

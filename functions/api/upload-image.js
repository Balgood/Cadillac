export async function onRequestPost({ request, env }) {
  try {
    if (!env.IMAGEKIT_PRIVATE_KEY) {
      return Response.json({
        error: 'ImageKit is not configured yet. Add IMAGEKIT_PRIVATE_KEY as a Cloudflare Pages secret.'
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

    const uploadForm = new FormData();
    uploadForm.append('file', file, file.name || 'clanktune-artwork');
    uploadForm.append('fileName', file.name || 'clanktune-artwork');
    uploadForm.append('folder', '/clanktune/token-artwork');
    uploadForm.append('useUniqueFileName', 'true');

    const credentials = btoa(env.IMAGEKIT_PRIVATE_KEY + ':');
    const uploadResponse = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + credentials },
      body: uploadForm
    });

    const result = await uploadResponse.json().catch(() => ({}));
    if (!uploadResponse.ok || !result.url) {
      return Response.json({
        error: result.message || result.help || 'ImageKit could not upload this artwork.'
      }, { status: uploadResponse.status >= 400 && uploadResponse.status < 600 ? uploadResponse.status : 502 });
    }

    return Response.json({ url: result.url });
  } catch (error) {
    return Response.json({ error: error?.message || 'Artwork upload failed.' }, { status: 500 });
  }
}

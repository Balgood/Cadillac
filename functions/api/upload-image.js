export async function onRequestPost({ request, env }) {
  try {
    if (!env.PINATA_JWT) {
      return Response.json({ error: 'Artwork upload is not configured yet. Add PINATA_JWT to Cloudflare Pages environment secrets.' }, { status: 503 });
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

    const upload = new FormData();
    upload.append('file', file, file.name || 'clanktune-token-artwork');
    upload.append('network', 'public');

    const response = await fetch('https://uploads.pinata.cloud/v3/files', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.PINATA_JWT },
      body: upload
    });
    const result = await response.json().catch(() => ({}));
    const cid = result?.data?.cid || result?.cid;
    if (!response.ok || !cid) {
      return Response.json({ error: result?.error?.details || result?.message || 'Could not upload artwork to IPFS.' }, { status: 502 });
    }

    return Response.json({ url: 'ipfs://' + cid });
  } catch (error) {
    return Response.json({ error: error?.message || 'Artwork upload failed.' }, { status: 500 });
  }
}

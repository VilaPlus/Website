import { api, type MediaRow } from '../api';

const MAX_SIDE = 1920;
const THUMB_SIDE = 960;

async function draw(source: CanvasImageSource, w: number, h: number, max: number, quality: number): Promise<{ blob: Blob; width: number; height: number }> {
  const k = Math.min(1, max / Math.max(w, h));
  const width = Math.round(w * k);
  const height = Math.round(h * k);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(source, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', quality));
  if (!blob) throw new Error('Não consegui preparar a imagem.');
  return { blob, width, height };
}

const asFile = (blob: Blob, name: string) => new File([blob], name, { type: blob.type });
const ext = (blob: Blob) => (blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg');

/** Fotos: reduz para 1920px, converte para WebP e cria a miniatura — tudo no browser, antes de enviar. */
async function prepareImage(file: File): Promise<FormData> {
  const form = new FormData();
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(`“${file.name}”: este formato não abre neste browser. Usa JPG, PNG ou WebP.`);
  }
  const keep = file.type === 'image/gif' || file.type === 'image/avif';
  const base = file.name.replace(/\.[^.]+$/, '') || 'foto';
  const main = await draw(bmp, bmp.width, bmp.height, MAX_SIDE, 0.82);
  // se o original já era mais leve e cabia, fica o original
  const original = keep || (file.size <= main.blob.size && Math.max(bmp.width, bmp.height) <= MAX_SIDE);
  form.append('file', original ? file : asFile(main.blob, `${base}.${ext(main.blob)}`));
  form.append('width', String(original ? bmp.width : main.width));
  form.append('height', String(original ? bmp.height : main.height));
  if (Math.max(bmp.width, bmp.height) > THUMB_SIDE) {
    const t = await draw(bmp, bmp.width, bmp.height, THUMB_SIDE, 0.74);
    form.append('thumb', asFile(t.blob, `${base}-t.${ext(t.blob)}`));
  }
  bmp.close();
  return form;
}

/** Vídeos: tira uma imagem de capa do próprio vídeo. */
async function prepareVideo(file: File): Promise<{ poster: Blob | null; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  try {
    await new Promise<void>((ok, no) => {
      video.onloadeddata = () => ok();
      video.onerror = () => no(new Error(`“${file.name}”: este vídeo não abre neste browser. Usa MP4 (H.264).`));
      video.src = url;
    });
    await new Promise<void>((ok) => {
      video.onseeked = () => ok();
      setTimeout(ok, 3000);
      video.currentTime = Math.min(0.6, (video.duration || 1) / 2);
    });
    const { blob } = await draw(video, video.videoWidth, video.videoHeight, THUMB_SIDE, 0.75);
    return { poster: blob, width: video.videoWidth, height: video.videoHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Envia uma foto ou um vídeo e devolve o registo criado. */
export async function uploadFile(file: File, blobStorage: boolean): Promise<MediaRow> {
  if (!/^(image|video)\//.test(file.type)) throw new Error(`“${file.name}” não é uma foto nem um vídeo.`);
  if (file.type.startsWith('image/')) {
    return (await api<{ media: MediaRow }>('POST', '/admin/media', await prepareImage(file))).media;
  }
  const { poster, width, height } = await prepareVideo(file);
  // Na Vercel os ficheiros grandes vão do browser direto para o armazenamento.
  if (blobStorage) {
    const { upload } = await import('@vercel/blob/client');
    const id = crypto.randomUUID();
    const opts = { access: 'public' as const, handleUploadUrl: '/api/admin/media/blob', headers: { 'x-vp-admin': '1' } };
    const main = await upload(`vilaplus/${id}.${file.type === 'video/webm' ? 'webm' : 'mp4'}`, file, opts);
    const cover = poster ? await upload(`vilaplus/${id}-p.${ext(poster)}`, poster, opts) : null;
    return (await api<{ media: MediaRow }>('POST', '/admin/media/register', { url: main.url, poster: cover?.url, name: file.name, width, height })).media;
  }
  const form = new FormData();
  form.append('file', file);
  form.append('width', String(width));
  form.append('height', String(height));
  if (poster) form.append('poster', asFile(poster, `capa.${ext(poster)}`));
  return (await api<{ media: MediaRow }>('POST', '/admin/media', form)).media;
}

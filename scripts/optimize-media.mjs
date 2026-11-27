#!/usr/bin/env node
/**
 * Otimiza as imagens e gera miniaturas/capas para o site.
 *
 *   npm run images
 *
 * O que faz (só processa ficheiros novos ou alterados — pode correr sempre que adicionares fotos):
 *  1. Fotos JPEG grandes → reduzidas para no máximo 1920px e recomprimidas (mesmo nome/extensão,
 *     para não partir links usados na Google Sheet).
 *  2. Gera uma miniatura WebP (máx. 960px) de cada imagem em public/assets/_thumbs/…
 *     usada nas grelhas (cards, álbuns, loja) para o site carregar muito mais rápido.
 *  3. Gera uma imagem de capa (poster) para cada vídeo em public/assets/_posters/… (requer ffmpeg).
 *  4. Escreve src/data/media-manifest.json com dimensões, miniaturas e capas.
 *
 * Os originais continuam no histórico do git, caso seja preciso recuperá-los.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const ASSETS = path.join(PUBLIC, 'assets');
const THUMBS = path.join(ASSETS, '_thumbs');
const POSTERS = path.join(ASSETS, '_posters');
const MANIFEST = path.join(ROOT, 'src', 'data', 'media-manifest.json');
const CACHE = path.join(ROOT, 'scripts', '.media-cache.json');

const MAX_SIDE = 1920;
const THUMB_SIDE = 960;
const RECOMPRESS_OVER_BYTES = 450 * 1024;
const IMAGE_RE = /\.(jpe?g|png|webp|avif)$/i;
const VIDEO_RE = /\.mp4$/i;

const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
const manifest = {};

const toUrl = (abs) => '/' + path.relative(PUBLIC, abs).split(path.sep).join('/');
const sha1 = (buf) => createHash('sha1').update(buf).digest('hex');

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (abs === THUMBS || abs === POSTERS) continue;
      out.push(...walk(abs));
    } else {
      out.push(abs);
    }
  }
  return out;
}

function walkAll(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const abs = path.join(dir, e.name);
    return e.isDirectory() ? walkAll(abs) : [abs];
  });
}

function hasFfmpeg() {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function optimizeImage(abs) {
  const url = toUrl(abs);
  let buf = fs.readFileSync(abs);
  const isJpeg = /\.jpe?g$/i.test(abs);

  // 1) recomprimir JPEGs grandes (apenas uma vez — controlado pelo hash em cache)
  if (isJpeg && cache[url] !== sha1(buf)) {
    const meta = await sharp(buf).metadata();
    const tooBig = Math.max(meta.width ?? 0, meta.height ?? 0) > MAX_SIDE;
    if (tooBig || buf.length > RECOMPRESS_OVER_BYTES || (meta.orientation ?? 1) !== 1) {
      const out = await sharp(buf)
        .rotate() // aplica a orientação EXIF (fotos de telemóvel)
        .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 78, mozjpeg: true, progressive: true })
        .toBuffer();
      if (out.length < buf.length || tooBig) {
        fs.writeFileSync(abs, out);
        console.log(`  ✓ ${url}  ${kb(buf.length)} → ${kb(out.length)}`);
        buf = out;
      }
    }
    cache[url] = sha1(buf);
  }

  // 2) miniatura WebP
  const meta = await sharp(buf).metadata();
  const thumbAbs = path.join(THUMBS, path.relative(ASSETS, abs)).replace(IMAGE_RE, '.webp');
  const needsThumb = Math.max(meta.width ?? 0, meta.height ?? 0) > THUMB_SIDE || buf.length > 120 * 1024;
  let thumb;
  if (needsThumb) {
    const srcHash = sha1(buf);
    if (!fs.existsSync(thumbAbs) || cache[`thumb:${url}`] !== srcHash) {
      fs.mkdirSync(path.dirname(thumbAbs), { recursive: true });
      await sharp(buf)
        .rotate()
        .resize({ width: THUMB_SIDE, height: THUMB_SIDE, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 72 })
        .toFile(thumbAbs);
      cache[`thumb:${url}`] = srcHash;
    }
    thumb = toUrl(thumbAbs);
  }

  manifest[url] = { w: meta.width, h: meta.height, ...(thumb ? { thumb } : {}) };
}

function posterFor(abs, ffmpeg) {
  const url = toUrl(abs);
  const posterAbs = path.join(POSTERS, path.relative(ASSETS, abs)).replace(VIDEO_RE, '.jpg');
  if (ffmpeg && !fs.existsSync(posterAbs)) {
    fs.mkdirSync(path.dirname(posterAbs), { recursive: true });
    try {
      execFileSync(
        'ffmpeg',
        ['-v', 'error', '-y', '-ss', '0.8', '-i', abs, '-frames:v', '1', '-vf', `scale='min(${THUMB_SIDE},iw)':-2`, '-q:v', '4', posterAbs],
        { stdio: 'ignore' },
      );
    } catch {
      console.warn(`  ! não foi possível gerar capa para ${url}`);
    }
  }
  if (fs.existsSync(posterAbs)) manifest[url] = { poster: toUrl(posterAbs) };
}

const kb = (n) => `${Math.round(n / 1024)}KB`;

async function main() {
  const files = walk(ASSETS);
  const ffmpeg = hasFfmpeg();
  if (!ffmpeg) console.warn('ffmpeg não encontrado — capas dos vídeos não serão geradas.');

  console.log(`A processar ${files.length} ficheiros…`);
  for (const abs of files) {
    if (IMAGE_RE.test(abs)) await optimizeImage(abs);
    else if (VIDEO_RE.test(abs)) posterFor(abs, ffmpeg);
  }

  // Remove miniaturas/capas de ficheiros que já não existem.
  const generated = new Set(Object.values(manifest).flatMap((e) => [e.thumb, e.poster].filter(Boolean)));
  for (const dir of [THUMBS, POSTERS]) {
    if (!fs.existsSync(dir)) continue;
    for (const abs of walkAll(dir)) {
      if (!generated.has(toUrl(abs))) {
        fs.rmSync(abs);
        console.log(`  − removido ${toUrl(abs)}`);
      }
    }
  }
  for (const key of Object.keys(cache)) {
    const url = key.replace(/^thumb:/, '');
    if (!manifest[url]) delete cache[key];
  }

  const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(MANIFEST, JSON.stringify(sorted, null, 1) + '\n');
  fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1) + '\n');
  console.log(`Manifesto escrito em ${path.relative(ROOT, MANIFEST)} (${Object.keys(sorted).length} entradas).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

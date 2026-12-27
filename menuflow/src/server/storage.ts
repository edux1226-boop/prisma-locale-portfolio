import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { AwsClient } from 'aws4fetch';
import sharp from 'sharp';
import { AppError } from '@/lib/errors';
import { env } from './env';

interface Driver {
  put(key: string, body: Buffer, type: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  /** Elimina tutto ciò che appartiene a un ristorante. */
  removePrefix(prefix: string): Promise<void>;
}

const local = (dir: string): Driver => {
  const file = (key: string) => path.resolve(/*turbopackIgnore: true*/ process.cwd(), dir, key);
  return {
    async put(key, body) { await mkdir(path.dirname(file(key)), { recursive: true }); await writeFile(file(key), body); },
    async get(key) { return readFile(file(key)).catch((e) => { if (e.code === 'ENOENT') return null; throw e; }); },
    async removePrefix(prefix) { await rm(file(prefix), { recursive: true, force: true }); },
  };
};

const s3 = (): Driver => {
  const { endpoint, bucket, region, accessKeyId, secretAccessKey } = env.storage;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) throw new Error('STORAGE_DRIVER=s3 richiede tutte le variabili S3_*');
  const aws = new AwsClient({ accessKeyId, secretAccessKey, region, service: 's3' });
  const url = (key: string) => `${endpoint.replace(/\/+$/, '')}/${bucket}/${key}`;
  const check = async (res: Response, what: string) => { if (!res.ok) throw new Error(`Storage ${what}: HTTP ${res.status}`); };
  return {
    async put(key, body, type) { await check(await aws.fetch(url(key), { method: 'PUT', body: new Uint8Array(body), headers: { 'content-type': type } }), 'scrittura'); },
    async get(key) {
      const res = await aws.fetch(url(key));
      if (res.status === 404) return null;
      await check(res, 'lettura');
      return Buffer.from(await res.arrayBuffer());
    },
    async removePrefix(prefix) {
      for (;;) {
        const res = await aws.fetch(`${url('').replace(/\/$/, '')}?list-type=2&max-keys=500&prefix=${encodeURIComponent(`${prefix}/`)}`);
        await check(res, 'elenco');
        const keys = [...(await res.text()).matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1]);
        if (!keys.length) return;
        for (const key of keys) await check(await aws.fetch(url(key), { method: 'DELETE' }), 'eliminazione');
      }
    },
  };
};

let driver: Driver | undefined;
const store = () => (driver ??= env.storage.driver === 's3' ? s3() : local(env.storage.dir));

export const KEY_RE = /^[0-9a-f-]{36}\/(photo|logo|cover)-[0-9a-f-]{36}$/;
const SIZES = { photo: [1200, 480], logo: [600, 600], cover: [1800, 900] } as const;
export const MAX_IMAGE = 12 * 1024 * 1024;

/** Ricodifica sempre l'immagine: toglie EXIF e posizione, e neutralizza file camuffati. */
export async function saveImage(rid: string, kind: keyof typeof SIZES, file: Buffer): Promise<string> {
  if (file.length > MAX_IMAGE) throw new AppError('L\'immagine supera i 12 MB.');
  const key = `${rid}/${kind}-${randomUUID()}`;
  try {
    const meta = await sharp(file, { limitInputPixels: 80_000_000 }).metadata();
    if (!meta.format || !['jpeg', 'png', 'webp', 'heif', 'avif', 'svg', 'gif'].includes(meta.format)) throw new Error('formato');
    const [large, small] = await Promise.all(SIZES[kind].map((w) =>
      sharp(file, { limitInputPixels: 80_000_000, density: meta.format === 'svg' ? 300 : undefined })
        .rotate().resize({ width: w, height: w, fit: 'inside', withoutEnlargement: meta.format !== 'svg' })
        .webp({ quality: kind === 'logo' ? 90 : 78 }).toBuffer()));
    await store().put(`${key}.webp`, large, 'image/webp');
    await store().put(`${key}-s.webp`, small, 'image/webp');
  } catch (e) {
    if ((e as Error).message?.startsWith('Storage') || (e as { code?: string }).code?.startsWith?.('E')) throw e;
    throw new AppError('Non riesco a leggere questa immagine. Usa un file JPG, PNG o WebP.');
  }
  return key;
}

export const readImage = (key: string, small = false) => store().get(`${key}${small ? '-s' : ''}.webp`);
export const deleteMedia = (rid: string) => store().removePrefix(rid);

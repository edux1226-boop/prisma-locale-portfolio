import { KEY_RE, readImage } from '@/server/storage';

/** Fotografie e loghi. Il nome contiene un identificativo casuale e non cambia mai contenuto. */
export async function GET(_: Request, { params }: RouteContext<'/media/[...key]'>) {
  const m = /^(.+?)(-s)?\.webp$/.exec((await params).key.join('/'));
  const file = m && KEY_RE.test(m[1]) ? await readImage(m[1], !!m[2]) : null;
  if (!file) return new Response('Non trovato', { status: 404 });
  return new Response(new Uint8Array(file), { headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=31536000, immutable' } });
}

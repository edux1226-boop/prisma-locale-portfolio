import type { MetadataRoute } from 'next';
import { getSettings } from '@/server/settings';

export const dynamic = 'force-dynamic';

/** Permette di aggiungere il pannello alla schermata Home: su un tablet cucina e sala si aprono a schermo intero. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { brand_name } = await getSettings();
  return {
    name: brand_name, short_name: brand_name, start_url: '/', scope: '/', display: 'standalone', background_color: '#000000', theme_color: '#000000', lang: 'it',
    icons: [192, 512].map((n) => ({ src: `/icons/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })),
  };
}

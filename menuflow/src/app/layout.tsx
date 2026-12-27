import type { Metadata, Viewport } from 'next';
import { env } from '@/server/env';
import { getSettings } from '@/server/settings';
import './globals.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { brand_name } = await getSettings();
  return { metadataBase: new URL(env.appUrl), title: { default: brand_name, template: `%s | ${brand_name}` }, description: 'Menù digitali e ordinazioni al tavolo.', icons: { icon: '/icons/icon.svg', apple: '/icons/icon-180.png' } };
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="it"><body className="antialiased">{children}</body></html>;
}

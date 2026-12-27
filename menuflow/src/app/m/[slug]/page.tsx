import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { preload } from 'react-dom';
import { MenuApp } from '@/components/menu/menu-app';
import { fontFiles } from '@/components/menu/theme';
import { isLang, type Lang } from '@/lib/langs';
import { mediaUrl } from '@/lib/media';
import { guestState } from '@/server/orders';
import { liveMenu } from '@/server/public';
import { readPass } from '@/server/table-pass';

const load = cache(liveMenu);

export async function generateMetadata({ params }: PageProps<'/m/[slug]'>): Promise<Metadata> {
  const live = await load((await params).slug);
  if (live === 'missing') return {};
  if (live === 'closed') return { title: { absolute: 'Menù non disponibile' }, robots: { index: false } };
  const r = live.snap.restaurant;
  return {
    title: { absolute: `${r.name}, il menù` }, description: r.description || `Il menù di ${r.name}${r.address ? `, ${r.address}` : ''}.`,
    robots: live.venue.restaurant.is_demo ? { index: false } : undefined,
    openGraph: { title: r.name, images: r.cover ? [mediaUrl(r.cover)] : undefined },
    // Il menù è del locale: il manifesto della piattaforma qui non serve.
    ...(r.logo ? { icons: { icon: mediaUrl(r.logo, true) } } : {}), manifest: null,
  };
}

export async function generateViewport({ params }: PageProps<'/m/[slug]'>) {
  const live = await load((await params).slug);
  return { themeColor: typeof live === 'string' ? '#EEF2EF' : live.snap.design.colors.bg };
}

/** La prima lingua del telefono che il locale offre. */
async function preferred(langs: Lang[]): Promise<Lang | undefined> {
  const wanted = ((await headers()).get('accept-language') ?? '').split(',').map((x) => x.trim().slice(0, 2).toLowerCase());
  return wanted.find((l): l is Lang => isLang(l) && langs.includes(l));
}

export default async function Page({ params }: PageProps<'/m/[slug]'>) {
  const { slug } = await params;
  const live = await load(slug);
  if (live === 'missing') notFound();
  if (live === 'closed') return (
    <main data-theme="venue" className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-sm"><h1 className="text-3xl leading-tight font-semibold tracking-[-0.02em]">Il menù non è disponibile in questo momento</h1><p className="mt-3 text-soft">Chiedi il menù al personale.</p></div>
    </main>
  );
  const { venue, snap, soldOut } = live;
  for (const f of fontFiles(snap.design.font)) preload(f, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  const guest = await guestState(venue, soldOut, await readPass(venue.restaurant.id));
  return <MenuApp slug={slug} snap={snap} soldOut={soldOut} showAllergens={venue.plan.features.allergens} guest={guest} startLang={await preferred(snap.restaurant.langs)} />;
}

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSettings } from '@/server/settings';
import { loadVenue } from '@/server/workspace';

export const metadata = { title: 'Privacy', robots: { index: false } };

/** Descrive ciò che il codice fa davvero. Il testo va comunque riletto da un consulente prima del lancio. */
export default async function Page({ params }: PageProps<'/m/[slug]/privacy'>) {
  const { slug } = await params;
  const v = await loadVenue({ slug });
  if (!v || v.restaurant.status === 'deleted') notFound();
  const s = await getSettings();
  const r = v.restaurant, orders = v.plan.features.ordering;
  const provider = s.legal_name || s.brand_name;
  return (
    <main data-theme="venue" className="min-h-dvh px-5 py-10">
      <article className="mx-auto max-w-[62ch] space-y-4 leading-relaxed [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold">
        <Link href={`/m/${slug}`} className="underline underline-offset-4">Torna al menù</Link>
        <h1 className="text-3xl leading-tight font-semibold tracking-[-0.02em]">Privacy del menù di {r.name}</h1>
        <p>Per leggere il menù non serve registrarsi e non chiediamo nome, email o telefono.</p>
        <h2>Chi tratta i dati</h2>
        <p>Il titolare è {r.name}{r.address && `, ${r.address}`}{r.email && `, ${r.email}`}. Il servizio è fornito da {provider}{s.legal_address && `, ${s.legal_address}`}{s.vat_number && `, partita IVA ${s.vat_number}`}, che agisce come responsabile del trattamento.</p>
        <h2>Cosa registriamo</h2>
        <p>Contiamo le scansioni del QR e le pagine aperte, con data, ora e numero del tavolo. Non salviamo l&apos;indirizzo IP né identificativi del telefono, quindi questi conteggi non permettono di risalire a chi legge. Li conserviamo al massimo 24 mesi.</p>
        {orders && <p>Se ordini, salviamo tavolo, piatti, varianti, note e orario: servono a preparare e consegnare l&apos;ordine. Non scrivere nelle note dati personali che non servono alla cucina. Per allergie e intolleranze parlane a voce con il personale.</p>}
        <p>Per proteggere il servizio dagli abusi usiamo per poco tempo un&apos;impronta cifrata dell&apos;indirizzo IP, che cambia ogni giorno e viene cancellata.</p>
        <h2>Cookie e memoria del telefono</h2>
        {orders ? <p>Usiamo solo strumenti tecnici: un cookie che ricorda per 4 ore a quale tavolo sei e la memoria del browser, dove resta il tuo ordine finché non lo invii. Non c&apos;è pubblicità né profilazione, per questo non trovi un banner di consenso.</p>
          : <p>Questo menù non usa cookie.</p>}
        <h2>I tuoi diritti</h2>
        <p>Puoi chiedere di accedere ai dati, correggerli o cancellarli scrivendo {r.email ? `a ${r.email}` : 'al locale'}{s.privacy_email && ` o a ${s.privacy_email}`}. Puoi anche rivolgerti al Garante per la protezione dei dati personali.</p>
      </article>
    </main>
  );
}

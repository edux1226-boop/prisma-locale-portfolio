export const metadata = { title: 'QR non attivo', robots: { index: false } };

export default async function Page({ searchParams }: PageProps<'/qr-non-attivo'>) {
  const off = (await searchParams).motivo === 'spento';
  return (
    <main data-theme="venue" className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-sm">
        <h1 className="text-3xl leading-tight font-semibold tracking-[-0.02em]">{off ? 'Questo QR è stato disattivato' : 'Questo QR non porta a nessun menù'}</h1>
        <p className="mt-3 text-soft">{off ? 'Chiedi al personale il menù aggiornato, oppure prova il QR di un altro tavolo.' : 'Il codice potrebbe essere rovinato o incompleto. Chiedi il menù al personale.'}</p>
      </div>
    </main>
  );
}

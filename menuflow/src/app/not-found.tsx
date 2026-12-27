import { LinkButton } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div data-theme="venue" className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-md space-y-4">
        <h1 className="text-3xl font-semibold tracking-tight">Questa pagina non esiste</h1>
        <p className="text-soft">Se hai inquadrato un QR al tavolo, chiedi al personale: il codice potrebbe essere stato disattivato.</p>
        <LinkButton href="/" look="primary">Vai all&apos;inizio</LinkButton>
      </div>
    </div>
  );
}

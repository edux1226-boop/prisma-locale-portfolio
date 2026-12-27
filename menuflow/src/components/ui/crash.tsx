'use client';
import { useEffect } from 'react';
import { Button } from './button';

export function Crash({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="mx-auto max-w-md space-y-4 px-6 py-24">
      <h1 className="text-2xl font-semibold tracking-tight">La pagina non si è caricata</h1>
      <p className="text-soft">I tuoi dati sono al sicuro. Riprova; se succede di nuovo, contatta l&apos;assistenza.</p>
      <Button look="primary" onClick={() => retry()}>Riprova</Button>
    </div>
  );
}

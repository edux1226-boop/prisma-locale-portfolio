import { LinkButton } from '@/components/ui/button';
export function Blocked({ reason, back }: { reason: string; back: string | null }) {
  return <main data-theme="venue" className="grid min-h-dvh place-items-center p-6"><div className="max-w-md text-center"><h1 className="text-2xl font-semibold">Questo schermo non è attivo</h1><p className="mt-2 mb-6 text-soft">{reason}</p>{back && <LinkButton look="primary" href={back}>Torna al pannello</LinkButton>}</div></main>;
}

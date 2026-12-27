/** Segno del marchio: un segnaposto da tavolo piegato. Il nome arriva dalle impostazioni. */
export function Wordmark({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  const px = size === 'lg' ? 34 : 26;
  return (
    <span className={`flex items-center gap-2.5 font-bold tracking-[-0.03em] ${size === 'lg' ? 'text-3xl' : 'text-xl'}`}>
      <svg width={px} height={px} viewBox="0 0 32 32" aria-hidden className="shrink-0">
        <path d="M9 4h14l7 24H2z" fill="var(--accent)" />
        <path d="M11.5 12h9M10.3 17h11.4M9.1 22h13.8" stroke="var(--on-accent)" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      {name}
    </span>
  );
}

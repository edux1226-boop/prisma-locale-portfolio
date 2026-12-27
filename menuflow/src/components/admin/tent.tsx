import { mediaUrl } from '@/lib/media';
import { inkOn } from '@/lib/design';

/** Segnaposto con i colori veri del menù: il cliente si riconosce prima di leggere il nome. */
export function Tent({ name, design, logo, size = 44 }: { name: string; design: { colors?: { bg: string; accent: string } }; logo: string | null; size?: number }) {
  const bg = design.colors?.bg ?? '#222222', accent = design.colors?.accent ?? '#888888';
  return (
    <span aria-hidden className="relative grid shrink-0 place-items-center overflow-hidden rounded-md border border-line font-bold" style={{ width: size, height: size, background: bg, color: inkOn(bg) }}>
      {logo ? <img src={mediaUrl(logo, true)} alt="" className="size-full object-contain p-1" /> : <span style={{ fontSize: size * .42 }}>{name.slice(0, 1).toUpperCase()}</span>}
      <i className="absolute inset-x-0 bottom-0 h-1.5" style={{ background: accent }} />
    </span>
  );
}

import type { ReactElement } from 'react';
import type { TemplateId } from '@/lib/design';
import type { Snapshot } from '@/lib/menu';
import { mediaUrl } from '@/lib/media';

type Props = { r: Snapshot['restaurant']; tagline: string; cover: boolean; ornaments: boolean };
const Logo = ({ r, className = 'm-logo' }: { r: Props['r']; className?: string }) => (r.logo ? <img className={className} src={mediaUrl(r.logo)} alt={r.name} /> : null);
const Cover = ({ r, on }: { r: Props['r']; on: boolean }) => (on && r.cover ? <img className="m-cover" src={mediaUrl(r.cover)} alt="" fetchPriority="high" /> : null);
const Place = ({ r }: { r: Props['r'] }) => (r.address || r.phone ? (
  <p className="m-place">{r.address && <span>{r.address}</span>}{r.phone && <a href={`tel:${r.phone.replace(/[^\d+]/g, '')}`}>{r.phone}</a>}</p>
) : null);
const Line = ({ children }: { children: string }) => (children ? <p className="m-tagline">{children}</p> : null);

const Minimal = ({ r, tagline, cover }: Props) => (
  <header className="m-head"><Cover r={r} on={cover} /><div className="m-head-in"><Logo r={r} /><h1>{r.name}</h1><div><Line>{tagline}</Line><Place r={r} /></div></div></header>
);
const Moderno = ({ r, tagline, cover }: Props) => (
  <header className="m-head" data-cover={cover && !!r.cover}><Cover r={r} on={cover} /><div className="m-block"><Logo r={r} /><h1>{r.name}</h1><Line>{tagline}</Line></div><Place r={r} /></header>
);
const Pizzeria = ({ r, tagline, cover, ornaments }: Props) => (
  <header className="m-head"><Cover r={r} on={cover} />
    {ornaments && <svg className="m-rings" viewBox="0 0 400 400" aria-hidden>{[190, 170, 150].map((q) => <circle key={q} cx="200" cy="200" r={q} />)}{Array.from({ length: 8 }, (_, i) => <path key={i} d="M200 50V200" transform={`rotate(${i * 45} 200 200)`} />)}</svg>}
    <div className="m-head-in"><Logo r={r} /><h1>{r.name}</h1><Line>{tagline}</Line><Place r={r} /></div>{ornaments && <i className="m-flag" aria-hidden />}</header>
);
const FineDining = ({ r, tagline, cover, ornaments }: Props) => (
  <header className="m-head"><Cover r={r} on={cover} /><Logo r={r} /><h1>{r.name}</h1>{ornaments && <svg className="m-sprig" viewBox="0 0 120 16" aria-hidden><path d="M2 8H50M70 8h48M60 2l6 6-6 6-6-6z" /></svg>}<Line>{tagline}</Line><Place r={r} /></header>
);
const StreetFood = ({ r, tagline, cover }: Props) => (
  <header className="m-head"><Cover r={r} on={cover} /><div className="m-sticker"><Logo r={r} /><h1>{r.name}</h1></div>{tagline && <p className="m-burst"><span>{tagline}</span></p>}<Place r={r} /></header>
);
const Pub = ({ r, tagline, cover, ornaments }: Props) => (
  <header className="m-head"><Cover r={r} on={cover} /><div className="m-sign">{ornaments && [0, 1, 2, 3].map((i) => <i key={i} className="m-rivet" aria-hidden />)}<Logo r={r} /><h1>{r.name}</h1><Line>{tagline}</Line></div><Place r={r} /></header>
);
const Sushi = ({ r, tagline, cover, ornaments }: Props) => (
  <header className="m-head">{ornaments && <i className="m-sun" aria-hidden />}<h1>{r.name}</h1><div className="m-side"><Logo r={r} /><Line>{tagline}</Line><Place r={r} /></div><Cover r={r} on={cover} /></header>
);
const Caffetteria = ({ r, tagline, cover, ornaments }: Props) => (
  <header className="m-head"><Cover r={r} on={cover} /><div className="m-label">
    {ornaments && <svg viewBox="0 0 320 200" preserveAspectRatio="none" aria-hidden><path d="M30 2H290C290 18 302 30 318 30V170C302 170 290 182 290 198H30C30 182 18 170 2 170V30C18 30 30 18 30 2Z" /></svg>}
    <Logo r={r} /><h1>{r.name}</h1><Line>{tagline}</Line></div><Place r={r} /></header>
);
const Trattoria = ({ r, tagline, cover }: Props) => (
  <header className="m-head"><Cover r={r} on={cover} /><div className="m-card"><Logo r={r} /><h1>{r.name}</h1><Line>{tagline}</Line><Place r={r} /></div></header>
);
const Luxury = ({ r, tagline, cover }: Props) => (
  <header className="m-head" data-cover={cover && !!r.cover}><Cover r={r} on={cover} /><div className="m-head-in"><Logo r={r} /><h1>{r.name}</h1><Line>{tagline}</Line></div><Place r={r} /></header>
);

export const HEADERS: Record<TemplateId, (p: Props) => ReactElement> = {
  minimal: Minimal, moderno: Moderno, pizzeria: Pizzeria, finedining: FineDining, streetfood: StreetFood,
  pub: Pub, sushi: Sushi, caffetteria: Caffetteria, trattoria: Trattoria, luxury: Luxury,
};

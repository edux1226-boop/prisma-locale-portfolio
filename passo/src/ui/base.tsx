import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { m } from 'motion/react';
import { useId, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Icona, type NomeIcona } from './Icona';
import { qui } from '../app/percorso';

type Variante = 'primario' | 'secondario' | 'fantasma' | 'pericolo';

const STILI: Record<Variante, string> = {
  primario: 'bg-inchiostro text-fondo active:opacity-85',
  secondario: 'bg-superficie-2 text-inchiostro active:bg-filo',
  fantasma: 'text-inchiostro active:bg-premuto',
  pericolo: 'bg-errore text-white active:opacity-85',
};

export function Pulsante({
  variante = 'primario',
  icona,
  pieno,
  className = '',
  children,
  ...resto
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; icona?: NomeIcona; pieno?: boolean }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 text-[16px] font-semibold transition-[background,opacity,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 ${STILI[variante]} ${pieno ? 'w-full' : ''} ${className}`}
      {...resto}
    >
      {icona && <Icona nome={icona} dimensione={20} />}
      {children}
    </button>
  );
}

export function PulsanteIcona({
  icona,
  etichetta,
  className = '',
  dimensione = 22,
  ...resto
}: ButtonHTMLAttributes<HTMLButtonElement> & { icona: NomeIcona; etichetta: string; dimensione?: number }) {
  return (
    <button
      type="button"
      aria-label={etichetta}
      title={etichetta}
      className={`grid size-11 shrink-0 place-items-center rounded-full text-tenue transition-colors active:bg-premuto ${className}`}
      {...resto}
    >
      <Icona nome={icona} dimensione={dimensione} />
    </button>
  );
}

export function Segmentato<T extends string>({
  valore,
  opzioni,
  onCambia,
  etichetta,
  piccolo,
}: {
  valore: T;
  opzioni: Array<{ valore: T; testo: string }>;
  onCambia: (v: T) => void;
  etichetta: string;
  piccolo?: boolean;
}) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={etichetta} className="relative flex rounded-2xl bg-superficie-2 p-1">
      {opzioni.map((o) => {
        const attivo = o.valore === valore;
        return (
          <button
            key={o.valore}
            type="button"
            role="radio"
            aria-checked={attivo}
            onClick={() => onCambia(o.valore)}
            className={`relative flex-1 rounded-xl px-2 font-semibold transition-colors ${piccolo ? 'min-h-10 text-[14px]' : 'min-h-11 text-[15px]'} ${
              attivo ? 'text-inchiostro' : 'text-tenue'
            }`}
          >
            {attivo && (
              <m.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-xl bg-superficie shadow-[0_1px_3px_rgb(0_0_0/0.12)]"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{o.testo}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Interruttore({
  attivo,
  onCambia,
  etichetta,
  descrizione,
}: {
  attivo: boolean;
  onCambia: (v: boolean) => void;
  etichetta: string;
  descrizione?: ReactNode;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex min-h-14 cursor-pointer items-center gap-4 py-2">
      <span className="flex-1">
        <span className="block text-[16px] font-medium">{etichetta}</span>
        {descrizione && <span className="mt-0.5 block text-[14px] leading-snug text-tenue">{descrizione}</span>}
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={attivo}
        onChange={(e) => onCambia(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-inchiostro ${
          attivo ? 'bg-inchiostro' : 'bg-filo'
        }`}
      >
        <span
          className={`absolute top-[2px] left-[2px] size-[27px] rounded-full shadow-[0_2px_6px_rgb(0_0_0/0.25)] transition-transform duration-200 ease-[var(--ease-uscita)] ${
            attivo ? 'translate-x-5 bg-fondo' : 'bg-white dark:bg-tenue'
          }`}
        />
      </span>
    </label>
  );
}

export function Etichetta({ children, htmlFor, aiuto }: { children: ReactNode; htmlFor?: string; aiuto?: ReactNode }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-3">
      <label htmlFor={htmlFor} className="text-[14px] font-semibold text-tenue">
        {children}
      </label>
      {aiuto && <span className="text-[13px] text-tenue">{aiuto}</span>}
    </div>
  );
}

/** Gruppo di righe su superficie, con separatori a filo. */
export function Gruppo({ titolo, children, piede }: { titolo?: ReactNode; children: ReactNode; piede?: ReactNode }) {
  return (
    <section className="mb-6">
      {titolo && <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">{titolo}</h2>}
      <div className="divide-y divide-filo overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie">{children}</div>
      {piede && <div className="mt-2 px-1 text-[13.5px] leading-snug text-tenue">{piede}</div>}
    </section>
  );
}

export function Riga({
  icona,
  titolo,
  sotto,
  destra,
  onClick,
  href,
  pericolo,
}: {
  icona?: ReactNode;
  titolo: ReactNode;
  sotto?: ReactNode;
  destra?: ReactNode;
  onClick?: () => void;
  href?: string;
  pericolo?: boolean;
}) {
  const contenuto = (
    <>
      {icona && <span className="grid size-9 shrink-0 place-items-center text-[20px]">{icona}</span>}
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[16px] font-medium ${pericolo ? 'text-errore' : ''}`}>{titolo}</span>
        {sotto && <span className="mt-0.5 block text-[14px] leading-snug text-tenue">{sotto}</span>}
      </span>
      {destra ?? ((onClick || href) && <Icona nome="destra" dimensione={18} className="shrink-0 text-tenue" />)}
    </>
  );
  const cls = 'flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left';
  if (href)
    return (
      <a href={qui(href)} className={`${cls} active:bg-premuto`}>
        {contenuto}
      </a>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={`${cls} active:bg-premuto`}>
        {contenuto}
      </button>
    );
  return <div className={cls}>{contenuto}</div>;
}

export function Intestazione({ titolo, sotto, destra, indietro }: { titolo: string; sotto?: ReactNode; destra?: ReactNode; indietro?: () => void }) {
  return (
    <header className="px-5 pt-4 pb-3">
      {indietro && (
        <button type="button" onClick={indietro} className="-ml-3 mb-1 flex min-h-11 items-center gap-1 rounded-xl pr-3 pl-1 text-[16px] font-medium text-tenue active:bg-premuto">
          <Icona nome="sinistra" dimensione={20} />
          Indietro
        </button>
      )}
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="titolo-display text-[34px]">{titolo}</h1>
          {sotto && <p className="mt-1 text-[15px] text-tenue">{sotto}</p>}
        </div>
        {destra}
      </div>
    </header>
  );
}

export function Vuoto({ icona, titolo, testo, azione }: { icona: ReactNode; titolo: string; testo: ReactNode; azione?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-8 py-12 text-center">
      <div className="mb-4 text-[44px] leading-none" aria-hidden="true">
        {icona}
      </div>
      <h2 className="text-[20px] font-bold tracking-tight">{titolo}</h2>
      <p className="mt-2 max-w-[32ch] text-[15.5px] leading-relaxed text-tenue">{testo}</p>
      {azione && <div className="mt-6">{azione}</div>}
    </div>
  );
}

/** Scala 1–5 per umore ed energia. */
export function Scala({
  valore,
  onCambia,
  etichetta,
  simboli,
  descrizioni,
}: {
  valore?: number;
  onCambia: (v: number | undefined) => void;
  etichetta: string;
  simboli: string[];
  descrizioni: string[];
}) {
  return (
    <div role="radiogroup" aria-label={etichetta} className="flex gap-1.5">
      {simboli.map((s, i) => {
        const v = i + 1;
        const attivo = valore === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={attivo}
            aria-label={`${etichetta}: ${descrizioni[i]}`}
            onClick={() => onCambia(attivo ? undefined : v)}
            className={`grid h-12 flex-1 place-items-center rounded-xl text-[22px] transition-all duration-150 ${
              attivo ? 'scale-105 bg-inchiostro/90 shadow-sm' : 'bg-superficie-2 grayscale-[0.6] active:scale-95'
            }`}
          >
            <span className={attivo ? '' : 'opacity-75'}>{s}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Stepper({
  valore,
  onCambia,
  min = 1,
  max = 9999,
  passo = 1,
  etichetta,
  unita,
  compatto,
}: {
  valore: number;
  onCambia: (v: number) => void;
  min?: number;
  max?: number;
  passo?: number;
  etichetta: string;
  unita?: string;
  /** Per le righe delle impostazioni: pulsanti e campo più stretti. */
  compatto?: boolean;
}) {
  const imposta = (v: number) => onCambia(Math.max(min, Math.min(max, v)));
  const btn = `grid ${compatto ? 'size-11' : 'size-12'} shrink-0 place-items-center rounded-xl bg-superficie-2 active:scale-95 disabled:opacity-35`;
  return (
    <div className={`flex items-center ${compatto ? 'gap-1.5' : 'gap-2'}`} role="group" aria-label={etichetta}>
      <button type="button" aria-label={`Diminuisci ${etichetta}`} onClick={() => imposta(valore - passo)} disabled={valore <= min} className={btn}>
        <Icona nome="meno" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label={etichetta}
        value={valore}
        min={min}
        max={max}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n) && e.target.value !== '') imposta(Math.round(n));
        }}
        className={`campo text-center font-semibold ${compatto ? 'w-14 px-1' : 'w-20'}`}
      />
      <button type="button" aria-label={`Aumenta ${etichetta}`} onClick={() => imposta(valore + passo)} disabled={valore >= max} className={btn}>
        <Icona nome="piu" />
      </button>
      {unita && <span className="ml-1 text-[15px] text-tenue">{unita}</span>}
    </div>
  );
}

export function Chip({
  attivo,
  onClick,
  children,
  stile,
  etichetta,
  disabled,
}: {
  attivo: boolean;
  onClick: () => void;
  children: ReactNode;
  stile?: React.CSSProperties;
  etichetta?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={attivo}
      aria-label={etichetta}
      onClick={onClick}
      disabled={disabled}
      style={stile}
      className={`inline-flex min-h-11 max-w-full shrink-0 items-center gap-1.5 rounded-[22px] border-[1.5px] px-3.5 py-1.5 text-left text-[15px] font-medium transition-colors disabled:opacity-40 ${
        attivo ? 'border-inchiostro bg-inchiostro text-fondo' : 'border-filo bg-superficie text-inchiostro active:bg-premuto'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Campo data che mostra sempre la data in italiano ("mercoledì 9 dicembre"): sopra c'è
 * il selettore nativo, trasparente, così il tocco apre il calendario del telefono.
 */
export function CampoData({
  valore,
  onCambia,
  min,
  max,
  disabled,
  etichetta,
  id,
  vuoto = 'Scegli una data',
  annullabile,
}: {
  valore: string;
  onCambia: (v: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  etichetta?: string;
  id?: string;
  vuoto?: string;
  annullabile?: boolean;
}) {
  const testo = valore ? format(new Date(`${valore}T12:00:00`), 'EEE d MMM yyyy', { locale: it }) : vuoto;
  return (
    <div className={`campo relative flex items-center gap-2 ${disabled ? 'opacity-50' : ''}`}>
      <Icona nome="calendarioPiu" dimensione={18} className="shrink-0 text-tenue" />
      <span className={`min-w-0 flex-1 truncate ${valore ? '' : 'text-tenue'}`}>{testo}</span>
      <input
        id={id}
        type="date"
        aria-label={etichetta}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        value={valore}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(e) => (e.target.value || annullabile) && onCambia(e.target.value)}
      />
      {annullabile && valore && !disabled && (
        <button type="button" onClick={() => onCambia('')} aria-label="Togli la data" className="relative z-10 -mr-2 grid size-9 place-items-center rounded-full text-tenue active:bg-premuto">
          <Icona nome="chiudi" dimensione={16} />
        </button>
      )}
    </div>
  );
}

/** Orario in 24 ore, a passi di 15 minuti: un menu, uguale su ogni telefono. */
export function CampoOra({ valore, onCambia, etichetta, disabled }: { valore: number; onCambia: (min: number) => void; etichetta: string; disabled?: boolean }) {
  const opzioni = Array.from({ length: 96 }, (_, i) => i * 15);
  if (!opzioni.includes(valore)) opzioni.push(valore);
  opzioni.sort((a, b) => a - b);
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  return (
    <select aria-label={etichetta} className="campo w-auto py-2 text-center disabled:opacity-40" value={valore} disabled={disabled} onChange={(e) => onCambia(Number(e.target.value))}>
      {opzioni.map((m) => (
        <option key={m} value={m}>
          {hhmm(m)}
        </option>
      ))}
    </select>
  );
}

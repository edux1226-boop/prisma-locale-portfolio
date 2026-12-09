import type { Area } from '../domain/tipi';
import type { Voce } from '../domain/piano';
import { pieno } from './colori';

/**
 * L'anello del giorno: un segmento per ogni task che conta oggi, nel colore della sua
 * area. Si riempie man mano che fai le cose: lo spettro della giornata.
 */
export function AnelloGiorno({
  voci,
  aree,
  dimensione = 132,
  spessore = 11,
  children,
}: {
  voci: Voce[];
  aree: Map<string, Area>;
  dimensione?: number;
  spessore?: number;
  children?: React.ReactNode;
}) {
  const r = (dimensione - spessore) / 2;
  const C = 2 * Math.PI * r;
  const n = voci.length;
  const spazio = n > 1 ? Math.min(6, (C / n) * 0.18) + spessore * 0.55 : 0;
  const lunghezza = n > 0 ? C / n - spazio : C;

  return (
    <div className="relative shrink-0" style={{ width: dimensione, height: dimensione }}>
      <svg width={dimensione} height={dimensione} viewBox={`0 0 ${dimensione} ${dimensione}`} className="-rotate-90" aria-hidden="true">
        {n === 0 && (
          <circle cx={dimensione / 2} cy={dimensione / 2} r={r} fill="none" stroke="var(--filo)" strokeWidth={spessore} strokeDasharray="2 10" strokeLinecap="round" />
        )}
        {voci.map((v, i) => {
          const inizio = i * (lunghezza + spazio) + spazio / 2;
          const colore = pieno(aree.get(v.areaId)?.colore ?? 'ardesia');
          const riempito = Math.max(0, lunghezza * v.frazione);
          return (
            <g key={v.task.id}>
              <circle
                cx={dimensione / 2}
                cy={dimensione / 2}
                r={r}
                fill="none"
                stroke="var(--filo)"
                strokeWidth={spessore}
                strokeLinecap={n > 1 ? 'round' : 'butt'}
                strokeDasharray={`${lunghezza} ${C}`}
                strokeDashoffset={-inizio}
              />
              <circle
                cx={dimensione / 2}
                cy={dimensione / 2}
                r={r}
                fill="none"
                stroke={colore}
                strokeWidth={spessore}
                strokeLinecap="round"
                strokeDasharray={`${riempito} ${C}`}
                strokeDashoffset={-inizio}
                style={{ transition: 'stroke-dasharray 0.6s cubic-bezier(0.22, 1, 0.36, 1)', opacity: riempito > 0 ? 1 : 0 }}
              />
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

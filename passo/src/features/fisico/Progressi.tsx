import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { useLocation } from 'wouter';
import { infoEsercizio } from '../../domain/fisico/esercizi';
import { andamentoEsercizio } from '../../domain/fisico/progressione';
import { giornoADate } from '../../domain/giorno';
import { primaDelGiorno } from '../../domain/testo';
import { maiuscola } from '../oggi/Oggi';
import { Gruppo, Intestazione, Riga, Vuoto } from '../../ui/base';
import { formatoKg, useFisico } from './dati';
import { GraficoLinea } from './GraficoLinea';

const num = (n: number) => n.toLocaleString('it-IT', { maximumFractionDigits: 1 });

export default function Progressi({ chiave }: { chiave?: string }) {
  const fisico = useFisico();
  const [, naviga] = useLocation();
  if (!fisico) return <div className="min-h-dvh" />;
  return chiave ? <Esercizio chiave={chiave} allenamenti={fisico.allenamenti} indietro={() => naviga('/fisico/progressi')} /> : <Elenco allenamenti={fisico.allenamenti} indietro={() => naviga('/fisico')} />;
}

function Elenco({ allenamenti, indietro }: { allenamenti: Parameters<typeof andamentoEsercizio>[1]; indietro: () => void }) {
  const chiavi = [...new Set(allenamenti.filter((a) => a.finitoIl).flatMap((a) => a.esercizi.filter((e) => e.serie.some((s) => s.fatta)).map((e) => e.chiave)))];
  const righe = chiavi
    .map((k) => ({ k, punti: andamentoEsercizio(k, allenamenti) }))
    .filter((x) => x.punti.length > 0)
    .sort((a, b) => b.punti.length - a.punti.length);
  return (
    <div className="pb-8">
      <Intestazione titolo="Progressi" sotto="Il massimale stimato dice se stai diventando più forte, anche quando cambiano le ripetizioni." indietro={indietro} />
      {righe.length === 0 ? (
        <Vuoto icona="🏋️" titolo="Ancora niente qui" testo="Chiudi la prima seduta: da lì in poi vedi crescere ogni esercizio." />
      ) : (
        <div className="px-4">
          <Gruppo piede="Massimale stimato: il peso che sollevi per una ripetizione, calcolato dalle tue serie (formula di Epley).">
            {righe.map(({ k, punti }) => {
              const primo = punti[0]!;
              const ultimo = punti[punti.length - 1]!;
              const delta = ultimo.massimale - primo.massimale;
              return (
                <Riga
                  key={k}
                  titolo={infoEsercizio(k).nome}
                  sotto={`${punti.length === 1 ? '1 seduta' : `${punti.length} sedute`} · ultima ${ultimo.kg > 0 ? `${formatoKg(ultimo.kg)} kg × ` : ''}${ultimo.rip}${punti.length > 1 && primo.massimale > 0 ? ` · ${delta >= 0 ? '+' : '−'}${num(Math.abs(delta))} kg dall'inizio` : ''}`}
                  href={`/fisico/progressi/${encodeURIComponent(k)}`}
                />
              );
            })}
          </Gruppo>
        </div>
      )}
    </div>
  );
}

function Esercizio({ chiave, allenamenti, indietro }: { chiave: string; allenamenti: Parameters<typeof andamentoEsercizio>[1]; indietro: () => void }) {
  const info = infoEsercizio(chiave);
  const punti = andamentoEsercizio(chiave, allenamenti);
  const conPeso = punti.some((p) => p.massimale > 0);
  return (
    <div className="pb-8">
      <Intestazione titolo={info.nome} indietro={indietro} />
      <div className="space-y-4 px-4">
        {punti.length === 0 ? (
          <p className="text-[15px] text-tenue">Ancora nessuna serie fatta per questo esercizio.</p>
        ) : (
          <section className="rounded-[var(--radius-gruppo)] bg-superficie p-4">
            <p className="text-[14px] font-semibold text-tenue">{conPeso ? 'Massimale stimato' : 'Ripetizioni migliori'}</p>
            <p className="titolo-display text-[32px]">
              {conPeso ? `${num(punti[punti.length - 1]!.massimale)} kg` : punti[punti.length - 1]!.rip}
            </p>
            {punti.length > 1 && (
              <div className="mt-3">
                <GraficoLinea
                  punti={punti.map((p) => ({ giorno: p.giorno, valore: conPeso ? p.massimale : p.rip, dettaglio: `${p.kg > 0 ? `${formatoKg(p.kg)} kg × ` : ''}${p.rip}` }))}
                  unita={conPeso ? 'kg' : 'rip.'}
                  descrizione={`${info.nome}: da ${num(conPeso ? punti[0]!.massimale : punti[0]!.rip)} a ${num(conPeso ? punti[punti.length - 1]!.massimale : punti[punti.length - 1]!.rip)}`}
                  titoloTabella={`Sedute di ${info.nome}`}
                />
              </div>
            )}
            <p className="mt-2 text-[13.5px] text-tenue">
              {maiuscola(primaDelGiorno('dal', Number(punti[0]!.giorno.slice(8))))}
              {format(giornoADate(punti[0]!.giorno), 'd MMMM', { locale: it })}, {punti.length === 1 ? 'una seduta' : `${punti.length} sedute`}.
            </p>
          </section>
        )}
        <p className="px-1 text-[14px] leading-snug text-tenue">{info.tecnica}</p>
      </div>
    </div>
  );
}

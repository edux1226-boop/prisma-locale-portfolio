import { useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { FASI } from '../../domain/fisico/scheda';
import { LIVELLI_ATTIVITA, obiettivi } from '../../domain/fisico/nutrizione';
import type { LivelloAttivita, ProfiloFisico } from '../../domain/fisico/tipi';
import { Interruttore, Intestazione, Pulsante, Segmentato, Stepper } from '../../ui/base';
import { mostraToast } from '../../ui/toast';

const PREDEFINITO: ProfiloFisico = { sesso: 'm', anni: 18, altezzaCm: 175, pesoKg: 70, attivita: 'bassa', contaKcal: true, aggiustamentoKcal: 0 };

export default function Profilo() {
  const repo = useRepo();
  const { impostazioni } = useDati();
  const [, naviga] = useLocation();
  const [p, setP] = useState<ProfiloFisico>(impostazioni.fisico ?? PREDEFINITO);
  const [pesoTesto, setPesoTesto] = useState(String(p.pesoKg).replace('.', ','));
  const peso = Number(pesoTesto.replace(',', '.'));
  const pesoOk = Number.isFinite(peso) && peso >= 30 && peso <= 250;
  const cambia = (patch: Partial<ProfiloFisico>) => setP({ ...p, ...patch });

  const salva = async () => {
    if (!pesoOk) return;
    await repo.salvaImpostazioni({ fisico: { ...p, pesoKg: Math.round(peso * 10) / 10 } });
    mostraToast({ testo: 'Profilo salvato' });
    naviga('/fisico/alimentazione');
  };

  const anteprima = pesoOk ? FASI.map((f) => ({ f, o: obiettivi(p, f, peso) })) : [];

  return (
    <div className="pb-8">
      <Intestazione titolo="Profilo" sotto="Per calorie e proteine. Resta su questo telefono." indietro={() => naviga('/fisico/alimentazione')} />
      <div className="space-y-6 px-4">
        <section className="space-y-4 rounded-[var(--radius-gruppo)] bg-superficie p-4">
          <div>
            <p className="mb-2 text-[14px] font-semibold text-tenue">Metabolismo calcolato come</p>
            <Segmentato
              etichetta="Metabolismo calcolato come"
              valore={p.sesso}
              onCambia={(sesso) => cambia({ sesso })}
              opzioni={[
                { valore: 'm', testo: 'Uomo' },
                { valore: 'f', testo: 'Donna' },
              ]}
            />
          </div>
          <Campo etichetta="Età">
            <Stepper etichetta="Età" valore={p.anni} min={13} max={90} onCambia={(anni) => cambia({ anni })} unita="anni" compatto />
          </Campo>
          <Campo etichetta="Altezza">
            <Stepper etichetta="Altezza" valore={p.altezzaCm} min={130} max={230} onCambia={(altezzaCm) => cambia({ altezzaCm })} unita="cm" compatto />
          </Campo>
          <Campo etichetta="Peso di oggi">
            <span className="flex items-center gap-2">
              <input className="campo w-24 text-center font-semibold tabular-nums" inputMode="decimal" aria-label="Peso in chili" value={pesoTesto} onChange={(e) => setPesoTesto(e.target.value.replace(/[^\d.,]/g, ''))} />
              <span className="text-[15px] text-tenue">kg</span>
            </span>
          </Campo>
          {!pesoOk && <p className="text-[14px] text-errore">Scrivi un peso tra 30 e 250 kg.</p>}
        </section>

        <section>
          <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">Quanto ti muovi fuori dalla palestra?</h2>
          <div role="radiogroup" aria-label="Attività" className="space-y-2">
            {(Object.keys(LIVELLI_ATTIVITA) as LivelloAttivita[]).map((k) => {
              const on = p.attivita === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => cambia({ attivita: k })}
                  className={`flex min-h-14 w-full flex-col justify-center rounded-2xl border-[1.5px] px-4 py-2.5 text-left transition-colors ${on ? 'border-inchiostro bg-superficie' : 'border-transparent bg-superficie'}`}
                >
                  <span className="text-[16px] font-semibold">{LIVELLI_ATTIVITA[k].testo}</span>
                  <span className="text-[14px] leading-snug text-tenue">{LIVELLI_ATTIVITA[k].dettaglio}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-[var(--radius-gruppo)] bg-superficie px-4">
          <Interruttore
            attivo={p.contaKcal}
            onCambia={(contaKcal) => cambia({ contaKcal })}
            etichetta="Conta anche le calorie"
            descrizione="Spento, segni solo le proteine e il peso fa da guida. Acceso, vedi anche le calorie del giorno."
          />
        </section>

        {anteprima.length > 0 && (
          <section>
            <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">I tuoi obiettivi nelle tre fasi</h2>
            <div className="overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie">
              <table className="w-full text-[14.5px] tabular-nums">
                <thead>
                  <tr className="text-[13px] text-tenue">
                    <th scope="col" className="px-4 pt-3 pb-1 text-left font-semibold">Fase</th>
                    <th scope="col" className="px-2 pt-3 pb-1 text-right font-semibold">Calorie</th>
                    <th scope="col" className="px-4 pt-3 pb-1 text-right font-semibold">Proteine</th>
                  </tr>
                </thead>
                <tbody>
                  {anteprima.map(({ f, o }) => (
                    <tr key={f.tipo} className="border-t border-filo/70">
                      <th scope="row" className="px-4 py-2.5 text-left font-medium">
                        {f.nome}
                        <span className="block text-[12.5px] font-normal text-tenue">
                          settimane {f.da}–{f.a}
                        </span>
                      </th>
                      <td className="px-2 py-2.5 text-right">{o.kcal.toLocaleString('it-IT')}</td>
                      <td className="px-4 py-2.5 text-right">{o.proteine} g</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 px-1 text-[13.5px] leading-snug text-tenue">
              Stime (formula di Mifflin-St Jeor): il peso medio di ogni settimana dirà se correggerle. {p.anni < 18 ? 'Sotto i 18 anni la definizione resta leggera, −300 kcal. ' : ''}
              Non è un consiglio medico: se hai dubbi o problemi di salute, parlane con il medico.
            </p>
          </section>
        )}

        <Pulsante pieno disabled={!pesoOk} onClick={() => void salva()}>
          Salva
        </Pulsante>
      </div>
    </div>
  );
}

function Campo({ etichetta, children }: { etichetta: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[16px] font-medium">{etichetta}</span>
      {children}
    </div>
  );
}

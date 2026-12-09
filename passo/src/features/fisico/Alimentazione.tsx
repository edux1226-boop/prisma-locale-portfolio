import { useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { andamentoPeso, CIBI_RAPIDI, cibiRecenti, mediaPeso, obiettivi, pesoAttuale, totali, type CiboRapido } from '../../domain/fisico/nutrizione';
import type { FaseNutrizione, GiornoAlimentazione, MisuraCorpo } from '../../domain/fisico/tipi';
import { differenzaGiorni } from '../../domain/giorno';
import { adessoIso, nuovoId } from '../../domain/id';
import { Gruppo, Pulsante, Riga } from '../../ui/base';
import { vibra } from '../../ui/feedback';
import { Foglio } from '../../ui/Foglio';
import { Icona } from '../../ui/Icona';
import { mostraToast } from '../../ui/toast';
import { modificaGiorno } from './azioni';
import { formatoKg, useFisico, usePosizione } from './dati';
import { TestataFisico } from './Fisico';
import { GraficoLinea, type PuntoLinea } from './GraficoLinea';

const SENZA_SCHEDA: FaseNutrizione = { da: 1, a: 1, tipo: 'mantenimento', nome: 'Mantenimento', descrizione: '', deltaKcal: 0, proteineGKg: 1.8 };
const num = (n: number) => n.toLocaleString('it-IT', { maximumFractionDigits: 1 });

export default function Alimentazione() {
  const repo = useRepo();
  const { oggi, impostazioni } = useDati();
  const [, naviga] = useLocation();
  const fisico = useFisico();
  const pos = usePosizione(fisico?.scheda, oggi);
  const [scrivi, setScrivi] = useState(false);
  const [pesata, setPesata] = useState(false);
  const [tutti, setTutti] = useState(false);

  if (!fisico) return <div className="min-h-dvh" />;

  const profilo = impostazioni.fisico;
  const fase = pos?.fase ?? SENZA_SCHEDA;
  const peso = profilo ? pesoAttuale(fisico.corpo, oggi, profilo) : null;
  const ob = profilo && peso ? obiettivi(profilo, fase, peso) : null;
  const giorno = fisico.alimentazione.find((g) => g.giorno === oggi);
  const tot = totali(giorno);
  const recenti = cibiRecenti(fisico.alimentazione);

  const cambia = (fn: (g: GiornoAlimentazione) => GiornoAlimentazione) => modificaGiorno(repo, giorno, oggi, fn);

  const aggiungi = async (c: CiboRapido) => {
    const voce = { id: nuovoId(), nome: c.nome, proteine: c.proteine, kcal: c.kcal || undefined, ora: adessoIso() };
    await cambia((g) => ({ ...g, voci: [...g.voci, voce] }));
    vibra('tocco');
    mostraToast({
      testo: `${c.nome}: +${c.proteine} g di proteine`,
      annulla: async () => {
        const [ora] = await repo.alimentazione(oggi, oggi);
        if (ora) await modificaGiorno(repo, ora, oggi, (g) => ({ ...g, voci: g.voci.filter((v) => v.id !== voce.id) }));
      },
    });
  };

  const togli = async (id: string) => {
    const voce = giorno?.voci.find((v) => v.id === id);
    await cambia((g) => ({ ...g, voci: g.voci.filter((v) => v.id !== id) }));
    if (voce)
      mostraToast({
        testo: `Tolto dalla giornata: ${voce.nome}`,
        annulla: async () => {
          const [ora] = await repo.alimentazione(oggi, oggi);
          await modificaGiorno(repo, ora, oggi, (g) => ({ ...g, voci: [...g.voci, voce].sort((a, b) => a.ora.localeCompare(b.ora)) }));
        },
      });
  };

  const fasi = fisico.scheda && pos ? fisico.scheda.fasi : null;
  const settimanaFase = fasi && pos ? pos.settimana - pos.fase.da + 1 : null;

  return (
    <div className="pb-6">
      <TestataFisico sezione="alimentazione" />
      <div className="space-y-4 px-4">
        {!profilo ? (
          <section className="rounded-[var(--radius-gruppo)] bg-superficie p-5">
            <h2 className="text-[19px] font-bold">Quanto ti serve mangiare?</h2>
            <p className="mt-1.5 text-[15px] leading-snug text-tenue">
              Con età, altezza e peso Passo calcola calorie e proteine per la fase in cui sei. I dati restano su questo telefono.
            </p>
            <Pulsante pieno className="mt-4" onClick={() => naviga('/fisico/profilo')}>
              Imposta il profilo
            </Pulsante>
          </section>
        ) : (
          <section className="rounded-[var(--radius-gruppo)] bg-superficie p-4" aria-label="Fase">
            <p className="text-[14px] font-semibold text-tenue">
              {fasi && settimanaFase ? `Fase ${fasi.indexOf(pos!.fase) + 1} di ${fasi.length} · settimana ${settimanaFase} di ${pos!.fase.a - pos!.fase.da + 1}` : 'Senza scheda'}
            </p>
            <h2 className="mt-0.5 text-[19px] font-bold">{fase.nome}</h2>
            <p className="mt-1 text-[14.5px] leading-snug text-tenue">{fasi ? fase.descrizione : 'Crea la scheda in Allenamento: le calorie seguiranno le fasi di massa e definizione.'}</p>
            {ob && (
              <p className="mt-2 text-[14px] text-tenue">
                Mantenimento stimato {num(ob.mantenimento)} kcal · {ob.deltaKcal > 0 ? `+${ob.deltaKcal}` : ob.deltaKcal} kcal
                {profilo.aggiustamentoKcal ? ` · correzione ${profilo.aggiustamentoKcal > 0 ? '+' : ''}${profilo.aggiustamentoKcal}` : ''}
              </p>
            )}
            {profilo.anni < 18 && fase.tipo === 'definizione' && (
              <p className="mt-2 text-[14px] leading-snug text-tenue">Sotto i 18 anni il deficit resta leggero (−300 kcal): stai ancora crescendo.</p>
            )}
          </section>
        )}

        <section className="space-y-4 rounded-[var(--radius-gruppo)] bg-superficie p-4" aria-label="Oggi">
          <Misura titolo="Proteine" valore={tot.proteine} obiettivo={ob?.proteine} unita="g" />
          {profilo?.contaKcal && <Misura titolo="Calorie" valore={tot.kcal} obiettivo={ob?.kcal} unita="kcal" />}
          <Contatore
            titolo="Acqua"
            sotto="bicchieri da 250 ml"
            valore={giorno?.acqua ?? 0}
            obiettivo={ob?.acqua ?? 8}
            onCambia={(n) => void cambia((g) => ({ ...g, acqua: n }))}
          />
          <Contatore
            titolo="Frutta e verdura"
            sotto="porzioni"
            valore={giorno?.verdure ?? 0}
            obiettivo={ob?.verdure ?? 5}
            onCambia={(n) => void cambia((g) => ({ ...g, verdure: n }))}
          />
        </section>

        <section aria-label="Aggiungi">
          <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">Cosa hai mangiato?</h2>
          <div className="grid grid-cols-2 gap-2">
            {[...recenti, ...(tutti ? CIBI_RAPIDI : CIBI_RAPIDI.slice(0, 8))].map((c) => (
              <button
                key={c.nome}
                type="button"
                onClick={() => void aggiungi(c)}
                className="flex min-h-15 flex-col items-start justify-center rounded-2xl bg-superficie px-3.5 py-2 text-left active:bg-premuto"
              >
                <span className="text-[15px] leading-tight font-semibold">{c.nome}</span>
                <span className="mt-0.5 text-[13px] text-tenue">
                  {c.porzione ? `${c.porzione} · ` : ''}
                  {c.proteine} g prot.{profilo?.contaKcal && c.kcal ? ` · ${c.kcal} kcal` : ''}
                </span>
              </button>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Pulsante variante="secondario" icona="matita" onClick={() => setScrivi(true)}>
              Scrivi tu
            </Pulsante>
            <Pulsante variante="fantasma" onClick={() => setTutti(!tutti)}>
              {tutti ? 'Meno' : 'Altri cibi'}
            </Pulsante>
          </div>
          <p className="mt-2 px-1 text-[13px] leading-snug text-tenue">Valori indicativi per porzioni comuni, a crudo dove serve. Non serve precisione: serve costanza.</p>
        </section>

        {giorno && giorno.voci.length > 0 && (
          <Gruppo titolo="Oggi">
            {[...giorno.voci].reverse().map((v) => (
              <Riga
                key={v.id}
                titolo={v.nome}
                sotto={`${v.proteine} g di proteine${v.kcal ? ` · ${v.kcal} kcal` : ''}`}
                destra={
                  <button type="button" aria-label={`Togli ${v.nome}`} onClick={() => void togli(v.id)} className="grid size-11 place-items-center rounded-full text-tenue active:bg-premuto">
                    <Icona nome="chiudi" dimensione={18} />
                  </button>
                }
              />
            ))}
          </Gruppo>
        )}

        <Peso corpo={fisico.corpo} tipoFase={fase.tipo} onPesata={() => setPesata(true)} profiloPresente={!!profilo} />

        <Gruppo>
          <Riga icona={<Icona nome="ingranaggio" />} titolo="Profilo e calcoli" sotto={profilo ? `${profilo.anni} anni · ${profilo.altezzaCm} cm · ${num(peso ?? profilo.pesoKg)} kg` : 'Età, altezza, peso, attività'} href="/fisico/profilo" />
        </Gruppo>
      </div>

      <Foglio aperto={scrivi} onChiudi={() => setScrivi(false)} titolo="Scrivi tu">
        {scrivi && (
          <NuovoCibo
            contaKcal={!!profilo?.contaKcal}
            onSalva={(c) => {
              setScrivi(false);
              void aggiungi(c);
            }}
          />
        )}
      </Foglio>
      <Foglio aperto={pesata} onChiudi={() => setPesata(false)} titolo="Il peso di oggi">
        {pesata && <NuovaPesata corpo={fisico.corpo} onChiudi={() => setPesata(false)} />}
      </Foglio>
    </div>
  );
}

function Misura({ titolo, valore, obiettivo, unita }: { titolo: string; valore: number; obiettivo?: number; unita: string }) {
  const frazione = obiettivo ? Math.min(1, valore / obiettivo) : 0;
  const fatto = !!obiettivo && valore >= obiettivo;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[16px] font-semibold">{titolo}</span>
        <span className="text-[15px] tabular-nums">
          <b>{num(valore)}</b>
          <span className="text-tenue">
            {obiettivo ? ` di ${num(obiettivo)}` : ''} {unita}
          </span>
        </span>
      </div>
      <div
        className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-superficie-2"
        role="progressbar"
        aria-label={titolo}
        aria-valuemin={0}
        aria-valuemax={obiettivo ?? 0}
        aria-valuenow={valore}
      >
        <div className={`h-full rounded-full transition-[width] duration-300 ${fatto ? 'bg-[var(--salvia)]' : 'bg-inchiostro'}`} style={{ width: `${frazione * 100}%` }} />
      </div>
    </div>
  );
}

function Contatore({ titolo, sotto, valore, obiettivo, onCambia }: { titolo: string; sotto: string; valore: number; obiettivo: number; onCambia: (n: number) => void }) {
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-semibold">{titolo}</p>
        <p className="text-[13.5px] text-tenue">
          <span className="tabular-nums">
            {valore} di {obiettivo}
          </span>{' '}
          {sotto}
        </p>
        <div className="mt-1.5 flex gap-1" aria-hidden="true">
          {Array.from({ length: Math.max(obiettivo, valore) }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i < valore ? (valore >= obiettivo ? 'bg-[var(--salvia)]' : 'bg-inchiostro') : 'bg-superficie-2'}`} />
          ))}
        </div>
      </div>
      <button type="button" aria-label={`Togli ${titolo.toLowerCase()}`} disabled={valore <= 0} onClick={() => onCambia(valore - 1)} className="grid size-11 shrink-0 place-items-center rounded-xl bg-superficie-2 active:scale-95 disabled:opacity-35">
        <Icona nome="meno" />
      </button>
      <button type="button" aria-label={`Aggiungi ${titolo.toLowerCase()}`} onClick={() => onCambia(valore + 1)} className="grid size-11 shrink-0 place-items-center rounded-xl bg-inchiostro text-fondo active:scale-95">
        <Icona nome="piu" />
      </button>
    </div>
  );
}

function Peso({ corpo, tipoFase, onPesata, profiloPresente }: { corpo: MisuraCorpo[]; tipoFase: FaseNutrizione['tipo']; onPesata: () => void; profiloPresente: boolean }) {
  const repo = useRepo();
  const { oggi, impostazioni } = useDati();
  const pesi = corpo.filter((m) => m.pesoKg && differenzaGiorni(m.giorno, oggi) <= 7 * 12);
  const oggiPeso = corpo.find((m) => m.giorno === oggi)?.pesoKg;
  const andamento = andamentoPeso(corpo, tipoFase, oggi);
  const punti: PuntoLinea[] = pesi.map((m) => {
    const media = mediaPeso(corpo, m.giorno, 7);
    return { giorno: m.giorno, valore: m.pesoKg!, media: media && media.quante >= 2 ? Math.round(media.media * 10) / 10 : undefined };
  });
  const profilo = impostazioni.fisico;
  const applica = async () => {
    if (!profilo) return;
    const prima = profilo.aggiustamentoKcal;
    await repo.salvaImpostazioni({ fisico: { ...profilo, aggiustamentoKcal: prima + andamento.correzione } });
    mostraToast({
      testo: `Calorie ${andamento.correzione > 0 ? '+' : ''}${andamento.correzione} kcal al giorno`,
      annulla: () => repo.salvaImpostazioni({ fisico: { ...profilo, aggiustamentoKcal: prima } }),
    });
  };
  return (
    <section className="rounded-[var(--radius-gruppo)] bg-superficie p-4" aria-label="Peso">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-bold">Peso</h2>
          <p className="text-[14px] text-tenue">{oggiPeso ? `Oggi ${num(oggiPeso)} kg` : 'Pesati la mattina, appena ti alzi'}</p>
        </div>
        <Pulsante variante={oggiPeso ? 'secondario' : 'primario'} onClick={onPesata}>
          {oggiPeso ? 'Correggi' : 'Pesati'}
        </Pulsante>
      </div>
      <div className="mt-3 rounded-2xl bg-superficie-2 p-3.5">
        <p className="text-[15px] font-semibold">{andamento.titolo}</p>
        <p className="mt-0.5 text-[14px] leading-snug text-tenue">{andamento.testo}</p>
        {andamento.correzione !== 0 && profiloPresente && (
          <Pulsante variante="primario" className="mt-3" onClick={() => void applica()}>
            {andamento.correzione > 0 ? 'Aggiungi' : 'Togli'} {Math.abs(andamento.correzione)} kcal
          </Pulsante>
        )}
      </div>
      {punti.length >= 2 && (
        <div className="mt-4">
          <GraficoLinea punti={punti} unita="kg" descrizione={`Peso delle ultime settimane: da ${num(punti[0]!.valore)} a ${num(punti[punti.length - 1]!.valore)} kg`} titoloTabella="Pesate" />
        </div>
      )}
    </section>
  );
}

function NuovaPesata({ corpo, onChiudi }: { corpo: MisuraCorpo[]; onChiudi: () => void }) {
  const repo = useRepo();
  const { oggi } = useDati();
  const attuale = corpo.find((m) => m.giorno === oggi);
  const ultima = [...corpo].filter((m) => m.pesoKg).sort((a, b) => b.giorno.localeCompare(a.giorno))[0];
  const [peso, setPeso] = useState(attuale?.pesoKg ? String(attuale.pesoKg).replace('.', ',') : ultima?.pesoKg ? String(ultima.pesoKg).replace('.', ',') : '');
  const [vita, setVita] = useState(attuale?.vitaCm ? String(attuale.vitaCm).replace('.', ',') : '');
  const n = Number(peso.replace(',', '.'));
  const v = Number(vita.replace(',', '.'));
  const valido = peso !== '' && Number.isFinite(n) && n >= 30 && n <= 250;
  const salva = async () => {
    await repo.salvaCorpo({ giorno: oggi, pesoKg: Math.round(n * 10) / 10, vitaCm: vita && Number.isFinite(v) && v > 30 ? Math.round(v * 10) / 10 : undefined, aggiornatoIl: adessoIso() });
    vibra('successo');
    onChiudi();
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valido) void salva();
      }}
    >
      <label className="block">
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Peso (kg)</span>
        <input className="campo text-[22px] font-semibold tabular-nums" inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value.replace(/[^\d.,]/g, ''))} autoFocus aria-label="Peso in chili" />
      </label>
      <label className="mt-4 block">
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Giro vita (cm), facoltativo</span>
        <input className="campo tabular-nums" inputMode="decimal" value={vita} onChange={(e) => setVita(e.target.value.replace(/[^\d.,]/g, ''))} aria-label="Giro vita in centimetri" placeholder="All'altezza dell'ombelico" />
      </label>
      <p className="mt-3 text-[13.5px] leading-snug text-tenue">
        Il peso cambia di uno o due chili da un giorno all'altro (acqua, sale, cena): conta la media della settimana, non la singola pesata.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {attuale ? (
          <Pulsante
            variante="secondario"
            onClick={() => {
              void repo.eliminaCorpo(oggi);
              onChiudi();
            }}
          >
            Elimina
          </Pulsante>
        ) : (
          <Pulsante variante="secondario" onClick={onChiudi}>
            Annulla
          </Pulsante>
        )}
        <Pulsante type="submit" disabled={!valido}>
          Salva
        </Pulsante>
      </div>
      {ultima && !attuale && <p className="mt-3 text-[13px] text-tenue">Ultima pesata: {formatoKg(ultima.pesoKg!)} kg, {differenzaGiorni(ultima.giorno, oggi) === 1 ? 'ieri' : `${differenzaGiorni(ultima.giorno, oggi)} giorni fa`}.</p>}
    </form>
  );
}

function NuovoCibo({ contaKcal, onSalva }: { contaKcal: boolean; onSalva: (c: CiboRapido) => void }) {
  const [nome, setNome] = useState('');
  const [proteine, setProteine] = useState('');
  const [kcal, setKcal] = useState('');
  const p = Number(proteine.replace(',', '.'));
  const k = Number(kcal.replace(',', '.'));
  const valido = nome.trim() !== '' && proteine !== '' && Number.isFinite(p) && p >= 0 && p < 300;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (valido) onSalva({ nome: nome.trim(), porzione: '', proteine: Math.round(p), kcal: kcal && Number.isFinite(k) ? Math.round(k) : 0 });
      }}
      className="space-y-4"
    >
      <label className="block">
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Cosa</span>
        <input className="campo" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={50} placeholder="Panino con tacchino" autoFocus />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Proteine (g)</span>
          <input className="campo tabular-nums" inputMode="numeric" value={proteine} onChange={(e) => setProteine(e.target.value.replace(/[^\d.,]/g, ''))} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Calorie{contaKcal ? '' : ' (facoltativo)'}</span>
          <input className="campo tabular-nums" inputMode="numeric" value={kcal} onChange={(e) => setKcal(e.target.value.replace(/[^\d.,]/g, ''))} />
        </label>
      </div>
      <p className="text-[13.5px] leading-snug text-tenue">Lo ritrovi tra i cibi da aggiungere con un tocco, i prossimi giorni.</p>
      <Pulsante pieno type="submit" disabled={!valido}>
        Aggiungi
      </Pulsante>
    </form>
  );
}

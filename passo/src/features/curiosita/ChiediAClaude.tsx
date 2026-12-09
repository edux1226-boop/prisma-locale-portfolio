import { useState } from 'react';
import { useDati } from '../../data/RepoProvider';
import { FORMATI, generaPrompt, TEMPI, type ArgomentoPrompt, type FormatoPrompt, type TempoPrompt } from '../../domain/prompt';
import type { Argomento, SessioneStudio } from '../../domain/tipi';
import { Interruttore, Pulsante, Segmentato } from '../../ui/base';
import { Foglio } from '../../ui/Foglio';
import { Icona } from '../../ui/Icona';
import { mostraToast } from '../../ui/toast';

const UMORI = ['', 'basso', 'giù', 'normale', 'buono', 'ottimo'];
const ENERGIE = ['', 'pochissima', 'poca', 'normale', 'buona', 'tanta'];

export function perPrompt(a: Argomento, sessioni: SessioneStudio[]): ArgomentoPrompt {
  return {
    titolo: a.titolo,
    perche: a.perche,
    stato: a.stato,
    note: a.note,
    cosaHoImparato: a.cosaHoImparato,
    minuti: sessioni.filter((s) => s.argomentoId === a.id).reduce((n, s) => n + s.minuti, 0),
  };
}

async function copia(testo: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(testo);
    return true;
  } catch {
    // Ripiego per contesti senza Clipboard API (http, vecchi Safari).
    const ta = document.createElement('textarea');
    ta.value = testo;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

export function ChiediAClaude({ aperto, onChiudi, argomentoId }: { aperto: boolean; onChiudi: () => void; argomentoId?: string }) {
  return (
    <Foglio aperto={aperto} onChiudi={onChiudi} titolo="Chiedi a Claude">
      {aperto && <Contenuto argomentoIniziale={argomentoId} onChiudi={onChiudi} />}
    </Foglio>
  );
}

function Contenuto({ argomentoIniziale, onChiudi }: { argomentoIniziale?: string; onChiudi: () => void }) {
  const { argomenti, sessioni, diario, oggi } = useDati();
  const oggiDiario = diario.find((d) => d.giorno === oggi);
  const [tempo, setTempo] = useState<TempoPrompt>(30);
  const [formato, setFormato] = useState<FormatoPrompt>('spiegazione');
  const [scelto, setScelto] = useState(argomentoIniziale ?? '');
  const [conStato, setConStato] = useState(true);
  const haStato = oggiDiario?.umore !== undefined || oggiDiario?.energia !== undefined;

  const ordinati = [...argomenti].sort((a, b) => a.ordine - b.ordine);
  const aperti = ordinati.filter((a) => a.stato !== 'completato');
  const argomento = argomenti.find((a) => a.id === scelto);
  const testo = generaPrompt({
    tempo,
    formato,
    umore: conStato ? oggiDiario?.umore : undefined,
    energia: conStato ? oggiDiario?.energia : undefined,
    argomento: argomento ? perPrompt(argomento, sessioni) : undefined,
    altri: ordinati.map((a) => perPrompt(a, sessioni)),
  });

  return (
    <div className="space-y-4 pb-2">
      <p className="text-[14.5px] leading-snug text-tenue">Passo prepara il messaggio, tu lo incolli in Claude. Non parte niente da qui: resta tutto sul telefono finché non lo incolli.</p>
      <div>
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Quanto tempo hai</span>
        <Segmentato etichetta="Quanto tempo hai" valore={String(tempo)} onCambia={(v) => setTempo(Number(v) as TempoPrompt)} opzioni={TEMPI.map((t) => ({ valore: String(t.valore), testo: t.etichetta }))} />
      </div>
      <label className="block">
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Su cosa</span>
        <select className="campo" value={scelto} onChange={(e) => setScelto(e.target.value)} aria-label="Argomento">
          <option value="">Scegli tu, Claude, tra i miei argomenti</option>
          {aperti.map((a) => (
            <option key={a.id} value={a.id}>
              {a.titolo}
            </option>
          ))}
          {argomento?.stato === 'completato' && <option value={argomento.id}>{argomento.titolo}</option>}
        </select>
      </label>
      <div>
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Come</span>
        <Segmentato etichetta="Come" valore={formato} onCambia={setFormato} opzioni={FORMATI.map((f) => ({ valore: f.valore, testo: f.etichetta }))} />
      </div>
      {haStato && (
        <div className="flex items-center gap-3 rounded-2xl bg-superficie-2 px-4 py-2.5">
          <span className="min-w-0 flex-1 text-[14.5px] leading-snug">
            Digli come stai oggi
            <span className="block text-[13px] text-tenue">
              {[oggiDiario?.umore ? `umore ${UMORI[oggiDiario.umore]}` : '', oggiDiario?.energia ? `energia ${ENERGIE[oggiDiario.energia]}` : ''].filter(Boolean).join(', ')} (dalla riflessione di oggi)
            </span>
          </span>
          <Interruttore attivo={conStato} onCambia={setConStato} etichetta="Includi umore ed energia di oggi" />
        </div>
      )}
      <div>
        <span className="mb-1.5 block text-[14px] font-semibold text-tenue">Il messaggio</span>
        <textarea readOnly value={testo} rows={8} className="campo h-auto resize-none py-3 text-[14px] leading-relaxed" aria-label="Messaggio per Claude" />
      </div>
      <div className="flex gap-2">
        <a
          href="https://claude.ai/new"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-superficie-2 px-4 text-[16px] font-semibold active:bg-filo"
        >
          Apri Claude
        </a>
        <Pulsante
          className="flex-[1.4]"
          icona="copia"
          onClick={() =>
            void copia(testo).then((ok) => {
              mostraToast({ testo: ok ? 'Copiato: incollalo nella chat con Claude' : 'Copia non riuscita: tieni premuto sul testo per copiarlo' });
              if (ok) onChiudi();
            })
          }
        >
          Copia
        </Pulsante>
      </div>
      <p className="flex items-start gap-2 text-[13px] leading-snug text-tenue">
        <Icona nome="info" dimensione={16} className="mt-0.5 shrink-0" />
        Quando hai finito, scrivi due righe in «Cosa ho imparato»: è lì che resta.
      </p>
    </div>
  );
}

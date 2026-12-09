# Passo — architettura (Checkpoint 1)

> "Un passo alla volta." App personale di disciplina, abitudini e produttività.
> PWA offline, dati solo sul dispositivo, interfaccia in italiano.

## 1. Stack

| Cosa | Scelta | Perché |
|---|---|---|
| Build | Vite 8 + React 19 + TypeScript 6 (strict) | Richiesto. TS 6 e non 7 perché typescript-eslint non supporta ancora la 7. |
| Stile | Tailwind CSS 4 + variabili CSS | Token di colore per tema chiaro/scuro e per area in un solo posto. |
| Dati | Dexie 4 (IndexedDB) dietro un'interfaccia `Repository` | Schema versionato con migrazioni; la UI non importa mai Dexie. |
| Date | date-fns 4 + locale `it` | Formattazione italiana. I calcoli sui giorni usano chiavi `YYYY-MM-DD` e aritmetica di calendario pura, quindi l'ora legale non può spostare un giorno. |
| Animazioni | Motion (ex Framer Motion), caricato con `LazyMotion` | Liste, fogli dal basso, riordino con trascinamento (`Reorder`) senza un'altra libreria. Tutto rispetta `prefers-reduced-motion`. |
| Grafici | **SVG scritti a mano** invece di Recharts | Servono 5 forme (barre, linea, ciambella, heatmap, calendario). Recharts pesa ~100 KB gzip e si adatta male a tema scuro e colori per area; i componenti SVG pesano pochi KB e sono accessibili (tabella dati nascosta per gli screen reader). |
| Router | wouter (~2 KB) | Cinque tab e qualche sotto-pagina: non serve di più. |
| PWA | vite-plugin-pwa (Workbox) | Precache di tutti gli asset, aggiornamento con avviso "Nuova versione". |
| Font | Inter (UI) + Fraunces (titoli e numeri grandi), self-hosted | Calda e personale senza perdere leggibilità; funzionano offline. |
| Test | Vitest (+ fake-indexeddb) e Playwright su viewport iPhone | |

## 2. Il giorno logico

- Ogni giorno è una chiave `YYYY-MM-DD` (`GiornoKey`).
- `giornoLogico(istante, impostazioni)`: legge l'ora "da orologio" nel fuso `Europe/Rome`
  (Intl), e se è prima dell'**ora di fine giornata** (default 04:00) il giorno è quello
  precedente. Un task segnato alle 02:30 di martedì conta per lunedì.
- Il fuso è un'impostazione (default `Europe/Rome`): se il telefono è in viaggio, i giorni
  non si spostano.
- Le settimane partono dal giorno scelto (default lunedì).

## 3. Modello dati definitivo

Tutti gli id sono stringhe (UUID), così una futura sincronizzazione non ha conflitti.
Ogni riga ha `creatoIl`/`aggiornatoIl` (ISO) per la sincronizzazione futura.
Le righe generate da "Dati demo" hanno `demo: true` e si eliminano in blocco.

### Area
`id, nome, emoji, colore (chiave di palette), ordine, archiviata, creatoIl, aggiornatoIl`
Il colore è una chiave (`ambra`, `salvia`, …) e non un esadecimale: ogni chiave ha la sua
variante chiara e scura con contrasto AA garantito.

### Task
```
id, titolo, areaId, tipo: 'check' | 'contatore', unita?, priorita: 1 | 2 | 3,
essenziale (per il Giorno minimo), argomentoId? (collegato a Curiosità),
nota?, ordine, archiviato, creatoIl, aggiornatoIl, demo?,
revisioni: Revisione[]
```
**Revisione** (ciò che decide *quando* e *quanto*):
```
dal: GiornoKey, ricorrenza, obiettivo (≥1; 1 per i check), durataStimataMin?, dataFine?
```
`ricorrenza` è una di:
- `{ tipo: 'una-volta', data }`
- `{ tipo: 'ogni-giorno' }`
- `{ tipo: 'giorni', giorni: [1..7] }` (1 = lunedì)
- `{ tipo: 'volte-settimana', volte }`

**Perché le revisioni**: modificare la ricorrenza, l'obiettivo o la durata di un task
crea una nuova revisione valida *da oggi*. I giorni passati continuano a usare la
revisione di allora: lo storico non cambia mai. Titolo, emoji e area si possono cambiare
liberamente (sono "chi è" il task, non "quando").
`dataInizio` = `revisioni[0].dal`.

### Log (evento di completamento)
```
id, taskId, giorno, quantita (sempre +1 o +n), timestamp (istante reale),
aPosteriori (registrato dopo il giorno), annullatoIl?, demo?
```
- Ogni tocco su "+" o sul check è un **nuovo evento**. Nessun contatore viene sovrascritto.
- "−" e "Annulla" **non cancellano**: marcano l'ultimo evento come annullato
  (`annullatoIl`). Lo storico resta completo nel backup; le statistiche ignorano gli
  eventi annullati. "Annulla" di un "−" ripristina l'evento.
- Un log a posteriori (giorno passato) salva il giorno scelto e il timestamp reale; non
  entra nella statistica "fascia oraria".

### Pianificazione (eccezioni al calendario)
```
id, giorno, taskId, tipo: 'salto' | 'aggiunta', motivo?, creatoIl, demo?
```
- **Salta oggi**: `salto` con motivo opzionale. Un giorno saltato è neutro: non conta
  nella percentuale e non rompe la serie.
- **Sposta a domani**: `salto` oggi (motivo "Spostato a domani") + `aggiunta` domani.
  Per un task una tantum cambia semplicemente la data.
- **Template di giornata**: aggiunge in blocco `aggiunta` per il giorno scelto.

### Template
`id, nome, emoji, taskIds[], ordine, creatoIl, aggiornatoIl`

### DiarioGiorno
`giorno (chiave), nota, umore 1–5?, energia 1–5?, aggiornatoIl, demo?`

### Argomento (Curiosità)
```
id, titolo, perche, stato: 'da-iniziare' | 'in-corso' | 'completato' | 'in-pausa',
note, risorse: { titolo?, url }[], progresso 0–100, cosaHoImparato (3 righe),
taskId? (contatore collegato), dataInizio?, dataFine?, ordine, creatoIl, aggiornatoIl, demo?
```
### SessioneStudio
`id, argomentoId, giorno, inizio (ISO), minuti, origine: 'timer' | 'manuale', demo?`
`minutiDedicati` di un argomento = somma delle sessioni (mai un numero sovrascritto).

### Frasi
- ~160 frasi incluse nel codice (non nel database), con id stabile, tema e autore solo se
  certo. Così si possono correggere negli aggiornamenti senza migrazioni.
- Tabella `frasi` per le **mie frasi** (`id, testo, autore?, tema, creatoIl`).
- Tabella `frasiPreferite` (`fraseId`), valida per entrambe.

### Traguardo
`id (chiave del badge), sbloccatoIl, giorno, demo?` — salvato per celebrare una volta sola.

### Impostazioni (riga unica)
```
nome?, tema: 'auto'|'chiaro'|'scuro', fineGiornataMin (240), fuso ('Europe/Rome'),
primoGiornoSettimana (1 = lunedì), sogliaSerie (%), pomodoro {lavoro 25, pausa 5,
pausaLunga 15, cicli 4}, promemoria {mattina, sera}, ultimoBackup?, onboardingFatto,
giornoMinimo: GiornoKey[] (giorni in cui è attivo), riepiloghiVisti[], fraseCambiata
{giorno, indice}, vibrazione, schemaVersione
```

### Indici Dexie (versione 1)
```
aree:          id, ordine
task:          id, areaId, ordine, archiviato
log:           id, giorno, taskId, [taskId+giorno], timestamp
pianificazione:id, giorno, taskId, [taskId+giorno]
template:      id
diario:        giorno
argomenti:     id, stato, ordine
sessioni:      id, argomentoId, giorno
frasi:         id
frasiPreferite:fraseId
traguardi:     id
impostazioni:  id
// versione 2 (Fisico)
schede:        id
allenamenti:   id, giorno, schedaId
alimentazione: giorno
corpo:         giorno
```
La versione 2 aggiunge solo tabelle: un backup della versione 1 resta valido e si apre
con le tabelle fisiche vuote. Il profilo fisico (età, altezza, peso, attività) sta in
`impostazioni.fisico` e non esce mai dal dispositivo, se non dentro un backup.
Le migrazioni future sono `db.version(n).stores(...).upgrade(...)`: ogni versione resta
nel codice, così un backup di oggi si apre anche tra due anni (il file di backup porta il
numero di versione e viene migrato all'import).

## 4. Regole di calcolo (funzioni pure in `src/domain`, tutte testate)

**Piano del giorno.** Un task è previsto nel giorno *g* se: non è archiviato (o lo è stato
dopo *g*), *g* è tra inizio e fine della revisione valida in *g*, la ricorrenza lo prevede
e non c'è un `salto`; oppure c'è un'`aggiunta`.

**"X volte a settimana".** Compare ogni giorno finché la quota settimanale non è
raggiunta ("2/3 questa settimana"). È **richiesto** in un giorno solo quando i giorni
rimasti nella settimana sono pari a quelli che mancano (altrimenti è facoltativo):
così lunedì non risulta "mancato" se lo faccio mercoledì, venerdì e domenica.

**Percentuale del giorno** = media su tutti i task previsti di
`min(1, quantità / obiettivo)`. Un contatore a 2/4 vale mezzo task. I facoltativi contano
solo se fatti (non possono abbassare la percentuale). Un giorno senza task previsti è
"vuoto" (non 0%).

**Serie (streak).**
- *Globale*: un giorno conta se la percentuale è ≥ soglia (default 60%) **oppure** sono
  stati completati tutti i task essenziali del Giorno minimo. I giorni vuoti sono neutri.
  Oggi non rompe mai la serie finché non è finito.
- *Per task*: occorrenze previste consecutive completate (giorni non previsti o saltati
  sono neutri). Per "X volte a settimana" la serie è in settimane.
- *Per area*: giorni consecutivi, tra quelli in cui l'area aveva qualcosa di previsto,
  con almeno un completamento nell'area.

**Mai saltare due volte.** Se ieri un task ricorrente era previsto e non è stato fatto
(né saltato di proposito), oggi è evidenziato con un messaggio dedicato.

## 5. Struttura delle cartelle

```
passo/
├── index.html · vite.config.ts · tsconfig*.json · eslint.config.js · playwright.config.ts
├── public/                  icone, splash, favicon
├── e2e/                     test Playwright (flusso principale su iPhone)
├── docs/                    questa architettura, revisioni, persona del revisore
└── src/
    ├── main.tsx · App.tsx   avvio, gestione errori del database, router
    ├── domain/              LOGICA PURA, nessun React né Dexie
    │   ├── tipi.ts          tutti i tipi del modello
    │   ├── giorno.ts        giorno logico, aritmetica di calendario, settimane
    │   ├── ricorrenza.ts    revisioni e "è previsto in questo giorno?"
    │   ├── piano.ts         piano del giorno, quote settimanali, stati
    │   ├── serie.ts         streak globale, per area, per task
    │   ├── statistiche.ts   KPI, aggregazioni, confronti, correlazioni
    │   ├── riepilogo.ts     "Riepilogo del mese" e "Il tuo anno" in italiano
    │   ├── traguardi.ts     definizione e verifica dei badge
    │   ├── messaggi.ts      messaggi contestuali gentili
    │   ├── frasi.ts         le ~160 frasi
    │   ├── prompt.ts        prompt "Chiedi a Claude cosa studiare"
    │   ├── backup.ts · csv.ts   export/import e validazione
    │   └── demo.ts          90 giorni di dati demo
    ├── data/
    │   ├── repository.ts    INTERFACCIA Repository (+ osservabili)
    │   ├── dexie/           schema, migrazioni, implementazione Dexie
    │   └── RepoProvider.tsx contesto React + hook `useDati`
    ├── ui/                  componenti base: Foglio, Toast, Anello, Coriandoli, Icona…
    ├── features/
    │   ├── oggi/            schermata Oggi, card task, riflessione, Giorno minimo
    │   ├── task/            elenco, editor, template, vista Domani
    │   ├── storico/         calendario, dettaglio giorno, ricerca diario
    │   ├── statistiche/     periodo, KPI, heatmap, grafici, riepiloghi
    │   ├── curiosita/       argomenti, timer, prompt per Claude, archivio
    │   ├── altro/           impostazioni, aree, backup, traguardi, frasi
    │   └── onboarding/      3 schermate al primo avvio
    └── styles/              token, tema chiaro/scuro, font
```

## 6. Schermate

Tab bar in basso: **Oggi · Storico · Statistiche · Curiosità · Fisico · Altro**

1. **Oggi** — saluto, data, frase del giorno, anello %, banner contestuali (mai saltare
   due volte, riepilogo del mese, backup, giornata storta), task per area comprimibili,
   riflessione in fondo, "+" fisso. Interruttore **Giorno minimo**.
   - Foglio "Nuovo task veloce" (titolo + area = 2 tocchi, "solo oggi" di default).
   - Foglio azioni (long-press): modifica, salta oggi, sposta a domani, archivia.
2. **Pianifica** (da Oggi e da Altro) — tutti i task filtrabili per area, riordino,
   editor completo, archivio, **Domani**, **Template**.
3. **Storico** — calendario mensile colorato, dettaglio del giorno (fatti/non fatti,
   quantità, nota, umore, energia, registrazione a posteriori), ricerca nel diario.
4. **Statistiche** — periodo e filtri, KPI con confronto, heatmap annuale, trend,
   distribuzione per area, totali dei contatori, giorni della settimana, fasce orarie,
   umore/energia, serie e record, riepilogo del mese e dell'anno.
5. **Curiosità** — argomenti per stato, dettaglio argomento, timer Pomodoro,
   "Chiedi a Claude", archivio "Cosa ho imparato".
6. **Fisico** — Allenamento (piano di 26 settimane, prossima seduta con i pesi suggeriti,
   seduta in corso con recupero e tecnica, scheda completa, progressi per esercizio) e
   Alimentazione (fase, proteine, acqua, verdure, calorie facoltative, pesate e andamento,
   profilo). Logica pura in `src/domain/fisico/`.
7. **Altro** — Traguardi, Frasi, Pianifica, Impostazioni (tema, giorno, aree,
   promemoria, backup, CSV, demo, reset).
8. **Onboarding** — 3 schermate: cos'è, come funziona il giorno (fine alle 04:00),
   crea i primi task.

## 7. Promemoria: cosa si può fare davvero

Una PWA senza server **non può programmare notifiche** affidabili né su iPhone né su
Android (le notifiche push richiedono un server; le "notification triggers" non esistono
più). Soluzione onesta:
- banner dentro l'app al momento giusto (mattina: pianifica; sera: com'è andata?);
- **file calendario (.ics)** con due promemoria ricorrenti da aggiungere al Calendario del
  telefono: notifiche vere, affidabili, senza server;
- spiegazione chiara in Impostazioni.

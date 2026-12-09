# Passo

App personale per disciplina, abitudini e produttività. Funziona offline, si installa sul telefono come un'app e tiene tutti i dati sul dispositivo: niente account, niente server.

Sei aree di partenza (📚 Studio, 🧠 Curiosità, 💪 Allenamento, 🎮 Divertimento, ❤️ Giorgia, 💼 Prisma Locale), modificabili da **Altro → Aree**.

## Cosa fa

- **Oggi**: task del giorno (spunte e contatori), anello di completamento, serie, annulla, Giorno minimo, pausa, riflessione della sera, frase del giorno. La giornata finisce alle 04:00, non a mezzanotte.
- **Pianificazione**: ricorrenze (una volta, ogni giorno, giorni fissi, X volte a settimana), template di giornata, vista Domani. Cambiare un task non riscrive lo storico.
- **Storico**: calendario, dettaglio del giorno, registrazioni a posteriori (fino a 2 giorni salvano la serie), ricerca nel diario.
- **Statistiche**: periodi con confronto, filtri per area e task, andamento, mappa dell'anno, ritmo per giorno e ora, umore ed energia, riepiloghi mensili e annuali.
- **Motivazione**: frasi (con fonte verificabile quando hanno un autore), preferite e tue, traguardi, giorni di pausa.
- **Fisico**: scheda di palestra di sei mesi con seduta guidata (pesi suggeriti, recupero, tecnica, scambio esercizi), progressi per esercizio; alimentazione con proteine, acqua, verdure, calorie facoltative e andamento del peso.
- **Curiosità**: argomenti, timer Pomodoro, «Chiedi a Claude» (prepara un messaggio da incollare), «Cosa ho imparato».
- **Impostazioni**: tema, fine giornata, inizio settimana, soglia della serie, promemoria, backup e ripristino, esportazione CSV, dati demo, cancella tutto.

## Avvio in locale

Serve Node.js 22.12 o più recente.

```bash
cd passo
npm install
npm run dev          # http://localhost:5173
```

| Comando | Cosa fa |
|---|---|
| `npm run dev` | Server di sviluppo con ricarica automatica |
| `npm run build` | Controllo dei tipi e build di produzione in `dist/` |
| `npm run preview` | Serve la build di produzione (per provare la PWA offline) |
| `npm run typecheck` | Solo il controllo dei tipi |
| `npm run lint` | ESLint, nessun avviso ammesso |
| `npm test` | Test unitari (Vitest) |
| `npm run e2e` | Test end-to-end su telefono emulato (Playwright), sulla build |
| `npm run verify` | Tutto quanto sopra, in ordine |
| `npm run icons` | Rigenera icone e schermate di avvio in `public/` |

Per il test end-to-end la prima volta può servire `npx playwright install chromium`. Prima di `npm run e2e` va fatta la build e non deve esserci un altro `vite preview` acceso.

Per provare l'app piena di dati: **Altro → Impostazioni → Genera dati demo** crea 90 giorni inventati, marcati come demo. Si cancellano in blocco senza toccare i dati veri.

## Pubblicarla

È un sito statico: dopo `npm run build` basta servire la cartella `dist/` su HTTPS (serve HTTPS per l'installazione e il funzionamento offline).

### Vercel

1. Importa il repository su [vercel.com](https://vercel.com).
2. In **Root Directory** scegli `passo`.
3. Il resto lo legge da `passo/vercel.json` (build `npm run build`, output `dist`, indirizzi dell'app e cache del service worker).

### Netlify

1. **Add new site → Import an existing project** e scegli il repository.
2. In **Base directory** scrivi `passo`.
3. Il resto lo legge da `passo/netlify.toml` (build `npm run build`, publish `dist`).

In alternativa, senza collegare il repository: `npm run build` e trascina la cartella `dist/` su [app.netlify.com/drop](https://app.netlify.com/drop). In questo caso gli indirizzi diretti (es. `/statistiche`) funzionano solo se aggiungi un file `dist/_redirects` con la riga `/* /index.html 200`.

## Installarla sul telefono

### iPhone (Safari)

1. Apri l'indirizzo dell'app in **Safari** (non in un'altra app o browser).
2. Tocca **Condividi** (il quadrato con la freccia in su).
3. Scorri e tocca **Aggiungi alla schermata Home**, poi **Aggiungi**.
4. Apri Passo dall'icona: parte a tutto schermo e funziona anche senza rete.

Su iPhone i dati di un'app installata restano separati da quelli di Safari. Se prima l'avevi usata in Safari, fai un backup lì e ripristinalo nell'app installata.

### Android (Chrome)

1. Apri l'indirizzo in **Chrome**.
2. Tocca **Installa app** nel banner, oppure **⋮ → Aggiungi a schermata Home → Installa**.
3. Apri Passo dall'icona.

### Aggiornamenti

Quando pubblichi una nuova versione, l’app la scarica da sola e mostra «C’è una nuova versione di Passo» con il pulsante per aggiornare. I dati restano.

## Backup e ripristino

I dati vivono solo su quel dispositivo (IndexedDB del browser). Se il telefono si rompe o cancelli i dati del browser, spariscono: il backup è l'unica copia.

**Fare un backup**: **Altro → Backup e ripristino → Salva un backup**.
- Su iPhone si apre il foglio di condivisione: scegli **Salva su File → iCloud Drive** (o mandalo a te per email).
- Su Android e computer il file finisce in **Download**.

Il file si chiama `passo-backup-AAAA-MM-GG-HHMM.json` e contiene tutto: task, storico, diario, argomenti, scheda, sedute, pasti, pesate, impostazioni. Se passano più di 7 giorni dall'ultimo, Oggi te lo ricorda.

**Ripristinare** (anche su un telefono nuovo): **Altro → Backup e ripristino → Scegli il file di backup**.
1. Passo controlla il file e mostra cosa contiene (data, task, completamenti, note, periodo).
2. Se il file è rovinato o non è di Passo, lo dice e non tocca niente.
3. Confermando, i dati del telefono vengono **sostituiti** da quelli del backup. Prima, se vuoi (attivo di default), Passo salva una copia di quello che c'è adesso.

Per analizzare i dati altrove: **Impostazioni → Esporta il registro in CSV** (separatore `;`, apribile con Excel e Numbers).

## Fisico: la scheda di sei mesi

**Fisico → Crea la scheda** prepara un piano di 26 settimane per arrivare all'estate: tre sedute a settimana in palestra (i giorni si scelgono e si cambiano quando vuoi), a rotazione.

| Seduta | Principali | Complementari |
|---|---|---|
| A · Squat e spinta | squat, panca piana | rematore con manubrio, lento con manubri, leg curl, alzate laterali, crunch ai cavi |
| B · Stacco e tirate | stacco rumeno, lat machine | panca inclinata con manubri, leg press, face pull, curl con manubri, pushdown |
| C · Spalle, schiena e gambe | lento avanti, rematore con bilanciere | affondi bulgari, hip thrust, croci ai cavi, alzate laterali, curl a martello |

| Settimane | Blocco | Principali | Alimentazione |
|---|---|---|---|
| 1–5 | Base | 3 × 8–10, 2 ripetizioni in tasca | massa pulita (+250 kcal) |
| 6 | Scarico | 2 serie, pesi al 90% | massa pulita |
| 7–11 | Ipertrofia | 4 × 6–8 | massa pulita |
| 12 | Scarico | | massa pulita |
| 13–17 | Forza | 4 × 4–6 | definizione (−400 kcal) |
| 18 | Scarico | | definizione |
| 19–24 | Definizione | 3 × 6–8, 1 in tasca | definizione |
| 25–26 | Rifinitura | 3 × 6–8 | mantenimento |

- **Doppia progressione**: quando chiudi tutte le serie al massimo delle ripetizioni, la volta dopo il peso sale; altrimenti si cercano più ripetizioni con lo stesso peso. Al cambio di blocco il peso si ricalcola dal massimale stimato; le settimane di scarico non abbassano il punto di partenza.
- **Calorie e proteine** si calcolano dal **Profilo** (età, altezza, peso, quanto ti muovi) con la formula di Mifflin-St Jeor. Il peso medio di ogni settimana dice se correggere di ±150 kcal. Sotto i 18 anni il deficit non supera le 300 kcal. Sono stime, non un consiglio medico.
- Il task «Allenamento» di Oggi segue i giorni della scheda e si spunta da solo quando chiudi una seduta.
- Peso, misure e pasti restano sul telefono come il resto, e finiscono nel backup.

## Promemoria: cosa si può e cosa no

Una web app non può mandare notifiche a orari fissi ad app chiusa in modo affidabile (su iPhone in particolare). Per questo **Impostazioni → Promemoria** offre **Aggiungi al calendario**: un file `.ics` con un evento ripetuto ogni giorno all'ora scelta, che il calendario del telefono notifica sempre. Il timer Pomodoro tiene il conto giusto anche ad app chiusa e registra il pomodoro quando la riapri; per sentire il suono di fine lascia l'app aperta (c'è l'opzione per tenere lo schermo acceso).

## Struttura

```
passo/
  src/
    domain/     logica pura e testata: giorni, ricorrenze, serie, statistiche, traguardi, timer, prompt, fisico
    data/       repository (interfaccia) e implementazione Dexie/IndexedDB con schema versionato
    features/   schermate: oggi, storico, statistiche, fisico, curiosita, altro, task, onboarding
    ui/         componenti di base, fogli, toast, icone, colori
  e2e/          test end-to-end
  scripts/      generazione di icone e schermate di avvio
  docs/         architettura e revisioni a ogni milestone
```

Dettagli tecnici in [`docs/ARCHITETTURA.md`](docs/ARCHITETTURA.md); le revisioni fatte a ogni milestone in [`docs/REVISIONI.md`](docs/REVISIONI.md).

# Revisioni con il "revisore persona"

A ogni checkpoint l'app è stata fatta revisionare da un agente istruito a ragionare come
te (vedi `PERSONA-REVISORE.md`). Qui trovi cosa ha detto, cosa ho risposto e cosa è
stato deciso. Le decisioni sono già nel codice.

---

## Checkpoint 1 — modello dati, regole, cartelle, schermate

### Cosa ha approvato
Giorno logico alle 04:00 con fuso fisso; log come eventi e revisioni dei task; serie che
non si rompe finché la giornata non è finita; facoltativi che non abbassano la
percentuale; promemoria via calendario (.ics) invece di notifiche finte; grafici SVG fatti
a mano; il nome **Passo** ("passo" è anche "salto il turno": ironia simpatica, resta).

### Cosa ha chiesto e cosa è stato deciso

| # | Richiesta del revisore | Decisione |
|---|---|---|
| 1 | Il Giorno minimo non aveva regole: con la febbre l'anello segnava 30% | **Accolta.** Con il Giorno minimo attivo contano solo gli essenziali (per un contatore basta 1 unità); gli altri task diventano facoltativi. Il giorno è segnato nel calendario. |
| 1b | Serve un **Giorno di pausa**, anche su più giorni (vacanza, malattia) | **Accolta.** Nuova tabella `pause` (dal, al, motivo). Un giorno di pausa è neutro: niente percentuale, la serie non si rompe, ma quello che fai conta nei totali. |
| 2 | "Mai saltare due volte" guardava solo a ieri | **Accolta.** Si confronta con l'occorrenza prevista precedente (palestra lun/mer/ven: se salti lunedì, mercoledì è evidenziato). Per "X volte a settimana" con la settimana precedente. Un solo messaggio (il task più importante), gli altri con un segno discreto. |
| 3 | "X volte a settimana" ogni giorno in lista riempie Oggi | **Accolta.** Riga compatta "Questa settimana" con i flessibili; entrano nella lista quando diventano richiesti. "Salta oggi" li nasconde solo per oggi. Prima settimana parziale: quota in proporzione ai giorni rimasti (minimo 1). Quota impossibile: "Questa settimana è andata così, la prossima si riparte", senza rosso. |
| 4 | Non si tocca "+" 90 volte per 90 minuti | **Accolta.** Passo configurabile per task (+1, +5, +15…), "Inserisci quantità", e un timer avviabile da qualunque contatore che aggiunge da solo minuti o pomodori. |
| 5 | Long-press nascosto e in conflitto con la selezione del testo su iPhone | **Accolta in parte.** Pulsante "⋯" da 44 px su ogni task (il long-press resta come scorciatoia, con la selezione del testo disattivata). Niente swipe: su una lista che scorre e si riordina fa più danni che altro. |
| 5b | Domani a un tocco da Oggi | **Accolta.** Selettore **Oggi / Domani** in cima. |
| 5c | All'1:30 deve essere chiaro che è ancora "lunedì" | **Accolta.** Dopo mezzanotte l'intestazione dice "Lunedì 9 · la giornata finisce alle 04:00". |
| 6 | I salti neutri possono gonfiare la serie | **Accolta.** Nelle statistiche: "Saltati: 4" accanto ai completati, senza giudizio. |
| 7 | Numeri che mentono | **Accolta.** Tolto il "progresso 0–100" degli argomenti (restano stato, minuti, sessioni). Correlazione umore/energia solo con almeno 14 giorni di diario e detta a parole. Distribuzione per area su minuti stimati e % di completamento, non su conteggi grezzi. |
| 8 | Incoerenze: archiviazione booleana, doppioni da template, priorità inutilizzata, persistenza | **Accolta.** `archiviatoIl` (giorno) su task e aree; un template non duplica un task già previsto; la priorità ordina i task nell'area e sceglie il messaggio "mai saltare due volte"; `navigator.storage.persist()` richiesto al primo avvio. |
| 9 | Inter è troppo generico | **Accolta.** Scelta tipografica nel checkpoint di design (vedi sotto). |

### Domande aperte, risposte
- **La soglia della serie** è spiegata nella schermata della serie, non solo nelle Impostazioni.
- **Log a posteriori e serie**: entro 2 giorni ripara la serie; oltre, conta nei totali ma non nella serie.
- **Giorgia (e ogni area)**: mai una percentuale in rosso per un'area. Messaggi solo se lo spazio cala per più settimane di fila, con tono gentile.
- **Frase del giorno**: si può nascondere dalle Impostazioni.

### Secondo giro sul Checkpoint 1 (confronto)
Il revisore ha accettato le due decisioni su cui non ero d'accordo (niente swipe; pausa
senza percentuale ma con i totali che contano: "se in vacanza vado in palestra, quella
palestra è vera") e ha trovato tre casi limite, tutti accolti:

1. **Rientro da una pausa**: le occorrenze dentro una pausa non contano come mancate, e
   "mai saltare due volte" guarda all'ultima occorrenza fuori pausa. Al rientro, un solo
   messaggio: "Bentornato, si riparte da qui".
2. **"X volte a settimana" con giorni di pausa**: la quota scala sui giorni fuori pausa.
3. **Pausa messa a posteriori**: si può, ma al massimo 2 giorni indietro (come i log a
   posteriori per la serie), così non diventa una gomma per cancellare la serie.

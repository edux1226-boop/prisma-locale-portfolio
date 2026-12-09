# Revisioni con il "revisore persona"

A ogni checkpoint l'app è stata fatta revisionare da un agente istruito a ragionare come
te. Il suo profilo non è più nel repository, perché conteneva dettagli personali. Qui trovi cosa ha detto, cosa ho risposto e cosa è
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

## M1 · Schermata Oggi (revisione su screenshot)

Il revisore ha guardato Oggi, il foglio azioni, l'elenco task e l'editor. Cinque punti, tutti accolti:

1. **Il "+" fisso stava accanto ai "+" dei contatori** e copriva i "⋯" dell'ultima riga: rischio
   di tocchi sbagliati. → Niente FAB: il "+" sta accanto a Oggi/Domani in alto, e in fondo alla
   lista c'è la riga "Aggiungi un task".
2. **I task finivano sotto la piega.** → Anello più piccolo (108 px) con i numeri a fianco,
   nota dopo mezzanotte in una riga ("Ancora martedì: la giornata finisce alle 04:00"),
   in cima al massimo un messaggio; backup e promemoria scendono sotto la lista.
3. **"21%" e "0 di 2" sembravano contraddirsi** (i contatori a metà contano in proporzione).
   → Al centro solo la percentuale; accanto "X di N fatti · K a metà". Su Domani: "N task ·
   circa X h" dalle durate stimate.
4. **"Ancora sveglio, Edo?" suonava come un rimprovero.** → "Buonanotte, Edo" tra l'1 e le 5.
   (Il campo data in formato americano negli screenshot è un artefatto del browser headless:
   sul telefono il selettore usa la lingua del sistema.)
5. **La riga "Template · Tutti i task" era rumore.** → Tolta. "Applica un template" compare nel
   foglio del nuovo task e nella vista Domani, solo se esistono template; "Tutti i task" resta in Altro.

Più due ritocchi all'onboarding: i task scritti a mano hanno lo stesso aspetto delle proposte,
e le aree vanno a capo invece di scorrere tagliate. Il toast con "Annulla" dura 4 secondi.

## M2 · Storico, dettaglio del giorno, impostazioni

Il revisore ha confermato le correzioni di M1 e trovato sei punti. Tutti accolti:

1. **Un tocco distratto nel passato cambiava le statistiche** ("se scopro un numero sbagliato
   smetto di fidarmi"). → Oltre i 2 giorni il dettaglio è in sola lettura: niente +/−, niente
   menu, niente "Registra". Si sblocca con "Modifica questo giorno". Ogni registrazione nel
   passato ha comunque il toast con Annulla.
2. **Orari e date all'americana** negli screenshot. → Orari dei promemoria con un menu in 24 ore
   a passi di 15 minuti; le date dell'editor mostrano sempre "mer 9 dic 2026" in italiano, con
   il selettore nativo del telefono sotto.
3. **Testi**: "2/2 in quella settimana" nei giorni passati; "settimana completa" al posto del
   testo troncato; il messaggio "mai due volte" non concorda più il genere col titolo del task
   ("Ieri hai saltato «…»", "La settimana scorsa non hai chiuso «…»"); il segnaposto della nota
   nei giorni passati non parla di domani.
4. **Contrasto del calendario**: quattro gradi invece di cinque, numero chiaro dal terzo grado,
   trattino della nota pieno.
5. **Impostazioni**: interruttori in inchiostro (il verde era l'unico colore non di un'area);
   il paragrafo sui promemoria è due righe più "Perché?".
6. **Ricerca**: dice "8 note" e, sopra, mostra i task col nome cercato ("Palestra · fatto in 34
   giorni") che portano alle statistiche di quel task.

## M3 · Statistiche

Giudizio del revisore: "solida e onesta". Sei punti, tutti accolti:

1. **Numeri che fanno sembrare peggio di come vanno le cose.** "57 su 91 giorni" per un task dal
   lunedì al venerdì → ora "su N in programma" (giorni con qualcosa di previsto, pause escluse).
   La serie d'area resta in giorni, ma i giorni senza niente di richiesto sono neutri, quindi
   un'area fatta di "3 volte a settimana" non si azzera nei giorni liberi.
2. **Cosa vedere per primo.** In cima una frase ("Dicembre 2026: 86%, 26 punti più di novembre.
   Divertimento e Giorgia vanno bene."), poi le tessere, poi subito "Le tue aree" con la serie
   dentro ogni riga (la sezione "Serie per area" non c'è più). La mappa dell'anno solo in Anno
   e Sempre. Il riepilogo del mese chiuso sale in cima nei primi 7 giorni del mese.
3. **"Le tue aree" era ambigua.** La barra di ogni area ora è la % fatta; il tempo è una riga a
   parte con la sua barra divisa e una legenda. Le ore sono dette come stima ("circa 5,5 h").
4. **Fasce orarie.** "19 volte" invece di "19"; l'asse parte dalla fine della giornata (04:00),
   così l'una di notte sta alla fine.
5. **Testi.** Niente confronti finti quando il periodo prima è vuoto; "all'8 dic", "l'89%",
   "la domenica"; i minuti sopra l'ora sempre in ore.
6. **Ritmo con pochi dati.** Sotto la soglia niente barre, solo il testo.

## M4 — Motivazione (traguardi, frasi, pause)

**Cosa ha detto il revisore**
1. «Quelle senza firma sono scritte per Passo» non era vero: diverse frasi erano di altri (James Clear, Jim Rohn, Jim Ryun, «fatto è meglio di perfetto», «non rompere la catena»…).
2. Il traguardo per l'area «Giorgia» («Giorgia, sul serio», «È parte di te») è imbarazzante se lo vede lei.
3. Testi dei traguardi: «Mai due volte: rimettiti in pari» dice il contrario della regola; due «Cento»; «Un mese» e «Il primo mese pieno» si confondono; «Pochi ci arrivano» è inventato; titoli da coach.
4. Dopo «Genera dati demo» parte la festa per 14 traguardi finti, e con i dati demo anche gli sblocchi veri finivano marcati demo.
5. Le pause non sono comode quando stai male: servono un accesso da Oggi, una fine aperta («fino a quando riparto») e nessun motivo preselezionato.
6. Le medaglie con 24 emoji sono la parte più generica; la griglia a due colonne lascia buchi.
In più: togliere «Settimana perfetta», che spinge al perfezionismo.

**Cosa ho fatto**
- Frasi: riscritte le 15 righe prese da altri o declinate al maschile; Seneca ora è «Riprenditi te stesso»; la nota dice onestamente che le frasi senza firma «non sono citazioni, a volte vicine a modi di dire comuni».
- Traguardi: testi neutri per le aree («25 giorni per «Giorgia»»), titoli distinti (Tre/Sette/Trenta/Cento di fila; Cento/Cinquecento/Mille cose fatte; «Un mese senza buchi»), «Mai due volte: dopo un giorno mancato, il giorno dopo ci sei». «Settimana perfetta» tolta.
- Medaglie tipografiche: numero in inchiostro pieno (o icona di linea), tratteggiate se da prendere; colore solo per le aree. Elenco a righe, senza buchi.
- Sentinella: i traguardi si calcolano due volte. Quelli raggiunti con i soli dati veri si festeggiano (e sostituiscono uno sblocco demo); quelli raggiunti solo grazie alla demo si salvano in silenzio, marcati demo. Il toast della demo lo dice.
- Pause: `al` facoltativo («Senza data», con tetto di 365 giorni nel calcolo), «Solo oggi», «Una data». Su Oggi c'è il pulsante «Pausa» accanto a Giorno minimo; durante la pausa l'anello dice «Giorno di pausa» e c'è «Riparto oggi». Nessun motivo preselezionato. Accorciare una pausa vecchia non tocca i giorni prima della finestra di recupero.
- Test: pausa aperta in `piano.test.ts`; `traguardi.test.ts` aggiornato.

**Dove non ero d'accordo**
- Ho tenuto «Il prossimo» in cima ai traguardi, ma senza il blocco nero: ora è una riga con la medaglia tratteggiata, così non urla.

## M5 — Curiosità, timer, Chiedi a Claude

**Cosa ha detto il revisore**
1. Il timer vive in Curiosità, ma la maggior parte dei pomodori è per lo studio o per il lavoro: serve un solo menu «Per cosa?», con prima i task di oggi, e l'ultima scelta ricordata.
2. Con il telefono sulla scrivania lo schermo si spegne e il pomodoro finisce in silenzio: serve tenere lo schermo acceso.
3. La schermata di fine pomodoro è debole: «00:00» non dice niente, il pulsante della pausa ha l'icona ‖ (sospendi), mancano «Salta la pausa» e «Ho finito», il toast copre i pallini.
4. Segnare «Fatto» non porta a scrivere «Cosa ho imparato», che è il premio della sezione.
5. Chiedi a Claude: troppi passaggi, i pulsanti finiscono sotto lo schermo.
6. «Ieri hai saltato «X»» suona come un'accusa, mentre in Passo «Salta» è la scelta neutra; «La regola è una sola» è una predica.
Da togliere: «A mano» grande quanto il Timer.

**Cosa ho fatto**
- Timer: un menu «Per cosa?» con gruppi (In programma oggi, Argomenti, Altri task), ultima scelta ricordata; se scegli un argomento, i minuti vanno anche nel suo task.
- Interruttore «Tieni lo schermo acceso» (Wake Lock), attivo di default, rilasciato quando il timer si ferma.
- Fine pomodoro: «+25 minuti» nell'anello, «Salvati in «…»» sopra; «Pausa, 5 min» senza icona, «Salta la pausa», «Ho finito». Sulla pagina del timer niente toast; la pillola fuori dal timer solo mentre il tempo scorre.
- Passando a «Fatto» si apre il foglio «Cosa hai imparato?», con «Più tardi».
- Chiedi a Claude: anteprima di tre righe che si apre al tocco; un pulsante fisso «Copia e apri Claude», più «Solo copia».
- Messaggio di Oggi: «Ieri niente «X»» · «Capita: oggi basta farlo una volta.» (e «L'altro è segnato con un punto» al singolare).
- «A mano» spostato nel menu ⋯ dell'argomento; il Timer prende tutta la larghezza.

**Dove non ero d'accordo**
- Il cestino delle sessioni aveva già l'Annulla nel toast: l'ho lasciato com'è.
- Non ho scurito lo schermo durante il timer: dal web non si può regolare la luminosità.

---

## Revisione finale — l'app intera, come la useresti

**Cosa ha detto il revisore**
1. Il repository su GitHub è **pubblico**: dentro ci sono Passo e il documento con il profilo del revisore, pieno di dettagli personali. Va spostato in un repository privato, e cancellare il branch dal remoto pubblico è una decisione tua: niente da fare senza chiedertelo, e niente merge su `main`.
2. Su iPhone, se apri Passo in Safari e cominci da lì, i dati restano in Safari e non passano all'app installata: la prima schermata deve dire di installarla.
3. L'anteprima del backup non dice cosa perdi: un backup vecchio con un giorno di storico sembra uguale a uno completo. E «del 1 dicembre» va scritto «dell'1 dicembre».
4. Il Giorno minimo senza essenziali non serve a niente: o li scegli all'inizio, o il pulsante deve farteli scegliere.
5. In Aree «0 task attivi» sembrava un errore.
6. Titoli tagliati: in Oggi la pillola «da riprendere» mangia il titolo; in «I tuoi task» si legge «90 min · esse…».
7. «Serie 0 giorni» in Statistiche (già corretto nel commit precedente).

**Cosa ho fatto**
- Il profilo del revisore non è più nel repository e nelle note ho tolto i dettagli personali. Resta però nella **cronologia** di git, che è pubblica: spostare il repository o renderlo privato è una scelta che lascio a te.
- iPhone in Safari: prima dell'onboarding c'è «Prima installala.» con i tre passi (Condividi → Aggiungi alla schermata Home → apri dall'icona). Si può comunque «Continuare in Safari».
- Backup: tabella «Nel backup / Ora qui» con i giorni di storico in testa; in rosso quello che diminuisce, e un avviso esplicito se il backup ha meno dati di quelli sul telefono. Date con l'elisione giusta ovunque («dell'1», «dall'8», «all'11», «l'8° giorno»), con un test.
- Onboarding: dopo la scelta dei task, «Quali non vuoi saltare mai?» per segnarne fino a tre come essenziali. In Oggi, «Giorno minimo» senza essenziali in programma apre «Scegli i tuoi essenziali» e solo dopo attiva il minimo.
- Titoli su due righe, pillole e dettagli sotto, sia in Oggi sia in «I tuoi task».

**Dove non ero d'accordo**
- «0 task attivi» era giusto: nella schermata della revisione non c'erano task. Con i dati il numero è corretto.

## Fisico (scheda di sei mesi, allenamento, alimentazione)

Controllato su iPhone 13 chiaro e scuro e su 320 px di larghezza.

- La settimana di scarico abbassava il punto di partenza della progressione: le sedute di scarico ora sono marcate e non contano come riferimento, nei grafici e nei record.
- I chili della prima serie non passavano alle serie successive, e si poteva spuntare una serie senza peso: corretti entrambi.
- Con tocchi molto rapidi una modifica poteva partire da uno stato vecchio della seduta: ogni modifica ora parte dall'ultimo stato salvato.
- La barra del recupero copriva l'ultima serie; la barra del piano non aveva legenda; «g» sulle schede dei cibi era ambiguo (ora «g prot.»).
- Con sei schede la barra in basso sforava a 320 px: le icone ora si stringono e le etichette scendono a 10 px solo sotto i 360 px.
- Testi controllati per restare neutri rispetto al genere («appena ti alzi», «Poco movimento»).

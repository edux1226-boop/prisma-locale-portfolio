# Architettura

## Analisi e scelte

Il prodotto ha tre momenti molto diversi: un ufficio che gestisce clienti e incassi, un ristoratore poco tecnico che cambia un prezzo dal telefono, un servizio serale in cui un ordine perso è un problema serio. Le decisioni seguono da qui.

| Tema | Scelta | Perché |
|---|---|---|
| Applicazione | Next.js (App Router), React, TypeScript, Tailwind | un solo progetto per pagine, API e menù pubblici resi dal server, veloci anche con poca rete |
| Database | PostgreSQL con Row Level Security | l'isolamento fra locali lo garantisce il database, non solo il codice; funziona su Supabase o su qualunque Postgres |
| Tempo reale | `LISTEN/NOTIFY` di Postgres e Server-Sent Events | nessun servizio in più da pagare o configurare; se il canale cade lo schermo rilegge ogni 5 secondi |
| Accessi | propri: scrypt, sessioni revocabili, codici per tablet | servono dispositivi di cucina senza email, che i servizi pronti gestiscono male |
| Pagamenti | Stripe Checkout, Billing e Portale | i dati delle carte non toccano mai la piattaforma; in alternativa incassi a mano |
| Fotografie | disco o archivio S3 | si parte senza account e si passa al cloud con una variabile |
| AI | API Claude, solo dal server | legge PDF, foto e testo; risposte in un formato controllato |
| PDF e QR | generati sul server con caratteri incorporati | uguali su ogni dispositivo e adatti alla stampa |

Rispetto allo stack suggerito, Supabase resta una destinazione possibile ma non un obbligo: autenticazione e tempo reale non dipendono da lui, quindi si può cambiare fornitore.

## Ruoli

| Ruolo | Vede e fa |
|---|---|
| Amministratore | tutti i clienti, piani, pagamenti, assistenza; entra nel pannello di ogni locale |
| Ristoratore | solo il proprio locale, entro i limiti del piano |
| Tablet cucina | solo gli ordini del proprio locale |
| Tablet sala | ordini, tavoli e chiamate del proprio locale |
| Cliente al tavolo | menù pubblicato e ordini del proprio tavolo, finché resta aperto |

Ogni richiesta apre una transazione con un ambito (`tenant`, `device`, `public`, `admin`, `system`) e le regole del database decidono quali righe esistono. L'applicazione usa un ruolo che non può aggirarle né modificare il registro delle attività. Un secondo controllo, nel codice, verifica piano e permessi prima di ogni operazione.

## Database

```
plans ─── subscriptions ─── restaurants ─┬─ users ── sessions, auth_tokens
                             payments ───┤
                                         ├─ categories ── items              bozza del menù
                                         ├─ menu_versions                    versioni pubblicate, immutabili
                                         ├─ dining_tables ─┬─ qr_codes       codici permanenti
                                         │                 ├─ table_sessions ── orders ── order_items
                                         │                 └─ service_requests   cameriere, conto
                                         ├─ devices                          tablet
                                         ├─ menu_events                      scansioni e visite anonime
                                         ├─ tickets ── ticket_messages
                                         ├─ ai_usage
                                         └─ audit_log                        solo scrittura e lettura
stripe_events, rate_limits, platform_settings
```

### Regole importanti

- **Bozza e versione pubblicata sono separate.** Pubblicare congela una copia. I clienti vedono solo quella; il QR porta sempre all'ultima.
- **Una «modifica» è una pubblicazione**, con quanti cambiamenti si vuole. La prima è gratuita; le correzioni tecniche fatte dall'amministratore non contano. Il conteggio riparte ogni mese dalla data di attivazione.
- **Segnare un piatto finito** vale subito e non consuma modifiche.
- **Nulla di importato o proposto dall'AI si pubblica da solo.** Le righe importate restano «da controllare» e bloccano la pubblicazione; le traduzioni non confermate non escono.
- **L'AI non aggiunge informazioni.** Un controllo indipendente dal modello scarta i testi che nominano ingredienti, numeri o qualità non scritti dal ristoratore.
- **Gli ordini** calcolano i prezzi sul server dalla versione pubblicata, hanno una chiave che impedisce i doppioni e conservano nomi e prezzi del momento.
- **Il valore degli ordini non è l'incasso**: l'interfaccia lo scrive ovunque compaia.

## Schermate

- **Amministratore** (scura): panoramica, clienti, scheda cliente (dati, abbonamento, pagamenti, storico del menù, problemi tecnici, registro), nuovo cliente, pagamenti, assistenza, piani e prezzi, attività, impostazioni.
- **Ristoratore** (chiara): inizio, menù con anteprima dal vivo, importazione, traduzioni, versioni, aspetto, QR e tavoli, ordini, statistiche, abbonamento, assistenza, impostazioni.
- **Servizio**: cucina (comande su sfondo nero, pulsanti grandi o trascinamento, suoni, coda senza rete), sala (chiamate, piatti pronti, mappa dei tavoli).
- **Cliente**: menù in dieci modelli grafici, scheda piatto, ordine, conferma, tavolo, privacy.

## Sicurezza e dati personali

- Password con scrypt; nel database i gettoni di sessione, invito e tablet sono solo impronte.
- Limiti sui tentativi di accesso, recupero, collegamento tablet, ordini e uso dell'AI.
- Le scritture sono accettate solo dalla stessa origine; Content Security Policy, HSTS, niente cornici esterne.
- Le immagini vengono sempre ricodificate: spariscono posizione GPS e file camuffati.
- Le notifiche Stripe sono firmate, applicate una volta sola e nell'ordine giusto.
- Il cliente al tavolo non lascia nome, email o telefono. L'unico cookie dice a quale tavolo è seduto e dura 4 ore: è tecnico, quindi non serve un banner. Le statistiche non salvano indirizzi IP.
- Esportazione completa dal pannello; eliminazione in due tempi: 30 giorni per ripensarci, poi cancellazione definitiva di dati e fotografie.
- Un QR fotografato potrebbe essere usato da casa. Chiudere il tavolo annulla i telefoni precedenti; con «solo se il tavolo è stato aperto dal personale» il rischio si riduce ai tavoli occupati.

## Servizi esterni e costi indicativi

Verifica i listini prima di fissare i prezzi ai clienti: cambiano.

| Voce | Obbligatoria | Ordine di grandezza |
|---|---|---|
| Server (VPS 2–4 GB) con database compreso | sì | 5–20 € al mese in tutto |
| Dominio | sì | 10–15 € all'anno |
| Copie di sicurezza fuori dal server | consigliata | 1–5 € al mese |
| Database gestito, in alternativa a quello sul server | no | circa 25 $ al mese |
| Stripe | solo per la carta | nessun canone, commissione su ogni incasso più quella di Billing |
| API Claude | solo per l'AI | a consumo: pochi centesimi per descrizioni e traduzioni di un piatto, di più per leggere un menù intero. I consumi per locale sono in `ai_usage` |
| Email SMTP | no | gratis o pochi euro ai volumi iniziali |
| Tablet | solo Premium | una tantum per cliente, coperto dal prezzo di installazione |

## Versione vendibile e passi successivi

Il nucleo indispensabile (clienti, menù, QR, piani, ordini, cucina, sala, statistiche, pagamenti) è costruito. Dopo i primi clienti reali, in quest'ordine:

1. Pilota con due o tre locali, uno per piano, e correzioni raccolte sul campo.
2. Stampante di comande per le cucine che non vogliono un tablet.
3. Fatturazione elettronica collegata a un gestionale via API.
4. Pagamento al tavolo, che richiede anche il collegamento con la cassa fiscale.
5. Accessi multipli per lo stesso locale e catene con più sedi.

## Limiti noti

- Ogni locale ha un solo account proprietario, più i tablet.
- Con molti processi applicativi ognuno tiene una connessione in ascolto sul database: il limite pratico è il numero di connessioni disponibili, ben oltre le centinaia di locali.
- Il controllo sulle parole dell'AI riconosce un elenco di ingredienti e qualità comuni in italiano: riduce il rischio, non sostituisce la rilettura, che infatti è obbligatoria prima di pubblicare.
- Se un piano non comprende la gestione degli allergeni il menù invita a chiedere al personale. L'obbligo di informare sugli allergeni (Reg. UE 1169/2011) resta del ristoratore.

# MenuFlow

Piattaforma per vendere menù digitali e ordinazioni al tavolo a ristoranti, pizzerie, bar e pub.
Un amministratore gestisce tutti i clienti; ogni ristoratore vede solo il proprio locale; i clienti al tavolo inquadrano un QR, senza installare nulla.

Le scelte tecniche, i ruoli, il database e i costi sono in [docs/ARCHITETTURA.md](docs/ARCHITETTURA.md).
Il nome «MenuFlow» si cambia dal pannello, in *Impostazioni*: non serve toccare il codice.

## Provarla sul proprio computer

Servono Node.js 22.15 o successivo e PostgreSQL 15 o successivo.

```bash
npm ci
createdb menuflow
cp .env.example .env.local      # poi compila le voci «Obbligatorie»
npm run db:migrate              # crea tabelle, regole di isolamento e ruolo limitato
npm run admin:create -- tu@esempio.it "Nome Cognome"   # stampa il link per scegliere la password
npm run db:demo                 # facoltativo: tre locali dimostrativi, uno per piano
npm run dev                     # http://localhost:3000
```

`npm run db:demo` stampa email e password dei tre locali. Sono segnati come prova: non entrano nei ricavi né nei conteggi. `npm run db:demo -- --reset` li ricrea.

| Indirizzo | Per chi |
|---|---|
| `/admin` | amministratore |
| `/locale/…` | ristoratore |
| `/dispositivo` | collegare un tablet di cucina o sala con il codice a 8 cifre |
| `/cucina/…`, `/sala/…` | ordini e tavoli in tempo reale |
| `/m/nome-del-locale` | menù pubblico |
| `/q/CODICE` | indirizzo permanente dentro ai QR e ai tag NFC |

## Dove si inseriscono le chiavi

Tutte in `.env.local` sul proprio computer, in `.env` con Docker, o fra le variabili dell'hosting. **Mai nel codice.** Senza una chiave la funzione resta spenta e l'interfaccia lo dice.

| Servizio | Variabili | Dove si ottengono | Senza |
|---|---|---|---|
| Assistente AI (descrizioni, traduzioni, lettura di foto e scansioni) | `ANTHROPIC_API_KEY` | platform.claude.com, API keys | si scrive a mano; PDF con testo, Word, Excel e CSV si importano comunque |
| Pagamenti con carta | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | dashboard.stripe.com, modalità test | si incassa con bonifico o contanti e si registra dal pannello |
| Email | `SMTP_URL`, `MAIL_FROM` | qualunque fornitore SMTP | i link di invito si copiano dal pannello |
| Fotografie su cloud | `STORAGE_DRIVER=s3` e `S3_*` | Supabase Storage, Cloudflare R2, S3 | restano sul disco del server |

Il modello AI predefinito richiede che l'organizzazione accetti la conservazione dei dati per 30 giorni; si cambia con `AI_MODEL`.

### Stripe, passo per passo

1. Nella dashboard Stripe resta in **modalità test** e copia la chiave segreta `sk_test_…` in `STRIPE_SECRET_KEY`.
2. *Sviluppatori → Webhook → Aggiungi endpoint*: indirizzo `https://TUO-DOMINIO/api/stripe/webhook`, eventi `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`. Copia il segreto `whsec_…` in `STRIPE_WEBHOOK_SECRET`.
3. *Impostazioni → Fatturazione → Portale clienti*: salva la configurazione, altrimenti «Carta, fatture e disdetta» non si apre. Disattiva il cambio di piano nel portale: i piani si cambiano dal pannello.
4. Crea un cliente con pagamento «Carta (Stripe)», entra come ristoratore, *Abbonamento → Paga e attiva*, carta di prova `4242 4242 4242 4242`. Per provare un rifiuto: `4000 0000 0000 0341`.
5. Quando tutto funziona, ripeti con le chiavi live. I clienti creati in test vanno rifatti.

Sul proprio computer: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.

## Metterla online

**Prima di stampare un solo QR** decidi il dominio definitivo e scrivilo in `APP_URL`: finisce dentro ai codici. Finché è un indirizzo locale il pannello avvisa di non stampare. Se un giorno cambi dominio, tieni attivo il vecchio con un reindirizzamento.

### Un solo server con Docker

Un VPS da 2 GB basta per iniziare. Punta il dominio al server, poi crea `.env` accanto a `docker-compose.yml`:

```ini
DOMAIN=app.tuodominio.it
APP_URL=https://app.tuodominio.it
POSTGRES_PASSWORD=     # openssl rand -hex 24
APP_DB_PASSWORD=       # openssl rand -hex 24
APP_SECRET=            # openssl rand -base64 32
CRON_SECRET=           # openssl rand -hex 24
# più le chiavi facoltative della tabella qui sopra
```

```bash
docker compose up -d --build
docker compose run --rm migrate node scripts/create-admin.mjs tu@esempio.it "Nome Cognome"
```

Certificato HTTPS, migrazioni e manutenzione quotidiana sono già compresi. Per aggiornare: `git pull && docker compose up -d --build`.

### Database gestito (Supabase, Neon o altri)

- `DATABASE_ADMIN_URL`: la connessione diretta del proprietario, usata solo da migrazioni e backup.
- `DATABASE_URL`: stesso host, utente `menuflow_app` e una password scelta da te: `npm run db:migrate` crea il ruolo. Su Supabase, attraverso il pooler, l'utente è `menuflow_app.RIFERIMENTO-PROGETTO`: in quel caso crea prima il ruolo eseguendo la migrazione con la connessione diretta.
- Con il pooler in modalità transazione (porta 6543) imposta `DATABASE_PREPARE=false` e `DATABASE_LISTEN_URL` con un indirizzo diretto o in modalità sessione: serve al tempo reale.

Il tempo reale tiene aperta una connessione per schermo: scegli un hosting con un processo sempre acceso (VPS, Railway, Render, Fly.io). Sulle piattaforme a funzioni brevi la cucina funziona lo stesso, ma si aggiorna ogni 5 secondi invece che all'istante.

### Manutenzione quotidiana

Docker la fa da solo. Altrove pianifica una volta al giorno `npm run jobs`, oppure una richiesta a `/api/cron` con intestazione `Authorization: Bearer CRON_SECRET`. Prepara le richieste di rinnovo una settimana prima, pulisce le sessioni e cancella definitivamente i clienti eliminati da oltre 30 giorni.

### Copie di sicurezza

`npm run backup` salva database e fotografie in `.data/backup` e tiene gli ultimi 30 giorni (servono gli strumenti `pg_dump` della stessa versione del database). Copiale anche **fuori** dal server.

```bash
# con Docker
docker compose exec -T db pg_dump -U postgres -Fc menuflow > db.dump
docker compose cp app:/data/media ./media

# ripristino su un database vuoto, poi la migrazione ricrea ruolo e permessi
pg_restore --no-owner -d "$DATABASE_ADMIN_URL" db.dump && npm run db:migrate
```

## Prove automatiche

```bash
npm run typecheck
npm test                         # richiede un database «menuflow_test», che viene azzerato
npm run build && npm run e2e     # versione di produzione, dal nuovo cliente al conto
```

Il database di prova predefinito è `postgres://postgres:postgres@localhost:5432/menuflow_test`; si cambia con `TEST_DATABASE_ADMIN_URL` e `E2E_DATABASE_ADMIN_URL`. Le prove di Stripe e S3 si attivano con i simulatori accesi: vedi `tests/external.test.ts`.

## Prima dei clienti veri

- [ ] `APP_URL` definitivo e in HTTPS
- [ ] Ragione sociale, sede, partita IVA ed email in *Impostazioni*: compaiono nell'informativa privacy di ogni menù
- [ ] Informativa e contratto (compresa la nomina a responsabile del trattamento) riletti da un consulente
- [ ] Fatture elettroniche: il pannello registra numero e importo, ma l'invio allo SdI si fa con il proprio gestionale
- [ ] Un backup fatto e **ripristinato** una volta per prova
- [ ] Un pagamento Stripe di prova completo, compreso un rifiuto e una disdetta
- [ ] Un servizio simulato con il tablet vero, il Wi-Fi del locale e due telefoni

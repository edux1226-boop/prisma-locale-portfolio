/**
 * Le frasi di Passo.
 *
 * Regola: un autore compare solo se la frase è sua, in un'opera che si può controllare
 * (indicata in `fonte`). Le traduzioni dal latino, dal greco e dal tedesco sono rese in
 * italiano corrente, fedeli al senso. Tutte le frasi senza autore sono originali di Passo:
 * nessuna è attribuita a qualcuno che non l'ha scritta.
 *
 * Gli id non cambiano mai: le preferite si appoggiano a quelli.
 */
import type { Frase, TemaFrase } from './tipi';

type Riga = [testo: string, tema: TemaFrase, autore?: string, fonte?: string];

const RIGHE: Riga[] = [
  // ---------------------------------------------------------------- Seneca
  ['Non è che abbiamo poco tempo: è che ne perdiamo molto.', 'disciplina', 'Seneca', 'La brevità della vita, 1'],
  ['La vita, se sai usarla, è lunga.', 'disciplina', 'Seneca', 'La brevità della vita, 2'],
  ['Mentre si rimanda, la vita passa.', 'disciplina', 'Seneca', 'Lettere a Lucilio, 1'],
  ['Riprenditi te stesso, e il tempo che finora ti veniva portato via, raccoglilo e custodiscilo.', 'disciplina', 'Seneca', 'Lettere a Lucilio, 1'],
  ['Tutto, Lucilio, ci è estraneo: solo il tempo è nostro.', 'disciplina', 'Seneca', 'Lettere a Lucilio, 1'],
  ['Afferra ogni ora: dipenderai meno dal domani se metterai mano all\'oggi.', 'disciplina', 'Seneca', 'Lettere a Lucilio, 1'],
  ['Chi è dappertutto non è da nessuna parte.', 'studio', 'Seneca', 'Lettere a Lucilio, 2'],
  ['Non è povero chi ha poco, ma chi desidera di più.', 'corpo-mente', 'Seneca', 'Lettere a Lucilio, 2'],
  ['Gli uomini, mentre insegnano, imparano.', 'studio', 'Seneca', 'Lettere a Lucilio, 7'],
  ['Sono più le cose che ci spaventano di quelle che ci schiacciano; soffriamo più nell\'immaginazione che nella realtà.', 'corpo-mente', 'Seneca', 'Lettere a Lucilio, 13'],
  ['Nessun vento è favorevole per chi non sa a quale porto vuole arrivare.', 'disciplina', 'Seneca', 'Lettere a Lucilio, 71'],
  ['Gran parte della bontà sta nel voler diventare buoni.', 'ripartenza', 'Seneca', 'Lettere a Lucilio, 34'],
  ['Anche dopo un cattivo raccolto bisogna seminare.', 'ripartenza', 'Seneca', 'Lettere a Lucilio, 81'],
  ['Comincia subito a vivere, e conta ogni giorno come una vita a sé.', 'disciplina', 'Seneca', 'Lettere a Lucilio, 101'],
  ['Non è perché le cose sono difficili che non osiamo; è perché non osiamo che sono difficili.', 'ripartenza', 'Seneca', 'Lettere a Lucilio, 104'],
  ['Si deve imparare finché si ignora qualcosa: cioè, a credere al proverbio, finché si vive.', 'studio', 'Seneca', 'Lettere a Lucilio, 76'],
  ['Non c\'è nulla di così difficile che la mente umana non possa vincere e rendere familiare con un esercizio costante.', 'costanza', 'Seneca', 'L\'ira, II, 12'],
  ['Il fuoco mette alla prova l\'oro, le difficoltà gli uomini forti.', 'ripartenza', 'Seneca', 'La provvidenza, 5'],
  ['Ciò che è stato duro da sopportare è dolce da ricordare.', 'ripartenza', 'Seneca', 'Ercole furioso, 656'],
  ['Non c\'è una via facile dalla terra alle stelle.', 'costanza', 'Seneca', 'Ercole furioso, 437'],
  ['Ovunque ci sia un essere umano, lì c\'è occasione di fare del bene.', 'relazioni', 'Seneca', 'La vita felice, 24'],
  ['Bisogna trattare il corpo con una certa severità, perché obbedisca all\'animo.', 'corpo-mente', 'Seneca', 'Lettere a Lucilio, 8'],

  // ---------------------------------------------------------------- Marco Aurelio
  ['Al mattino, quando ti alzi controvoglia, abbi pronto questo pensiero: mi alzo per fare il mio lavoro di uomo.', 'disciplina', 'Marco Aurelio', 'Pensieri, V, 1'],
  ['Non vivere come se avessi davanti diecimila anni.', 'disciplina', 'Marco Aurelio', 'Pensieri, IV, 17'],
  ['Basta discutere di come debba essere un uomo buono: sii buono.', 'disciplina', 'Marco Aurelio', 'Pensieri, X, 16'],
  ['L\'anima prende il colore dei suoi pensieri.', 'corpo-mente', 'Marco Aurelio', 'Pensieri, V, 16'],
  ['Ciò che ostacola l\'azione fa avanzare l\'azione. Ciò che sbarra la strada diventa la strada.', 'ripartenza', 'Marco Aurelio', 'Pensieri, V, 20'],
  ['Se non è giusto, non farlo; se non è vero, non dirlo.', 'disciplina', 'Marco Aurelio', 'Pensieri, XII, 17'],
  ['Guarda dentro di te: dentro c\'è la fonte del bene, che può sempre zampillare, se sempre scavi.', 'corpo-mente', 'Marco Aurelio', 'Pensieri, VII, 59'],
  ['Sii come il promontorio contro cui si infrangono di continuo le onde: resta saldo, e intorno a lui si placa il ribollire dell\'acqua.', 'costanza', 'Marco Aurelio', 'Pensieri, IV, 49'],
  ['Il modo migliore di difendersi è non diventare come chi ti fa del male.', 'relazioni', 'Marco Aurelio', 'Pensieri, VI, 6'],
  ['Non sprecare la parte di vita che ti resta in pensieri sugli altri.', 'corpo-mente', 'Marco Aurelio', 'Pensieri, III, 4'],
  ['Da nessuna parte ci si ritira con più quiete e meno fastidi che nella propria anima.', 'corpo-mente', 'Marco Aurelio', 'Pensieri, IV, 3'],
  ['Compi ogni azione come se fosse l\'ultima della tua vita.', 'disciplina', 'Marco Aurelio', 'Pensieri, II, 5'],
  ['Se una cosa è difficile per te, non pensare che sia impossibile per un essere umano.', 'ripartenza', 'Marco Aurelio', 'Pensieri, VI, 19'],
  ['Il tempo è un fiume di eventi, una corrente impetuosa.', 'disciplina', 'Marco Aurelio', 'Pensieri, IV, 43'],

  // ---------------------------------------------------------------- Epitteto
  ['Delle cose, alcune dipendono da noi, altre no.', 'corpo-mente', 'Epitteto', 'Manuale, 1'],
  ['Non sono le cose a turbare gli uomini, ma i giudizi che essi danno delle cose.', 'corpo-mente', 'Epitteto', 'Manuale, 5'],
  ['Se vuoi progredire, accetta di sembrare ingenuo o sciocco sulle cose esterne.', 'studio', 'Epitteto', 'Manuale, 13'],
  ['Per quanto tempo ancora aspetterai prima di ritenerti degno delle cose migliori?', 'disciplina', 'Epitteto', 'Manuale, 51'],
  ['Nessuna cosa grande nasce all\'improvviso: nemmeno il grappolo d\'uva o il fico.', 'costanza', 'Epitteto', 'Diatribe, I, 15'],
  ['Ogni abitudine e ogni capacità si conserva e cresce con le azioni corrispondenti: camminando si diventa camminatori, correndo corridori.', 'costanza', 'Epitteto', 'Diatribe, II, 18'],
  ['Se vuoi leggere bene, leggi; se vuoi scrivere, scrivi.', 'studio', 'Epitteto', 'Diatribe, II, 18'],
  ['Prima di\' a te stesso chi vuoi essere; poi fa\' quello che devi fare.', 'disciplina', 'Epitteto', 'Diatribe, III, 23'],
  ['È impossibile imparare ciò che si crede di sapere già.', 'studio', 'Epitteto', 'Diatribe, II, 17'],
  ['A un banchetto non spiegare come si deve mangiare: mangia come si deve.', 'disciplina', 'Epitteto', 'Manuale, 46'],

  // ---------------------------------------------------------------- Aristotele, Platone, greci
  ['Diventiamo giusti compiendo azioni giuste, temperanti compiendo azioni temperanti, coraggiosi compiendo azioni coraggiose.', 'costanza', 'Aristotele', 'Etica Nicomachea, II, 1'],
  ['Le cose che bisogna aver imparato prima di farle, le impariamo facendole.', 'studio', 'Aristotele', 'Etica Nicomachea, II, 1'],
  ['Una rondine non fa primavera, né la fa un solo giorno.', 'costanza', 'Aristotele', 'Etica Nicomachea, I, 7'],
  ['Il piacere che si prova in un\'attività la rende più precisa e più duratura.', 'lavoro', 'Aristotele', 'Etica Nicomachea, X, 5'],
  ['Tutti gli uomini per natura desiderano sapere.', 'studio', 'Aristotele', 'Metafisica, I, 1'],
  ['L\'amico è un altro se stesso.', 'relazioni', 'Aristotele', 'Etica Nicomachea, IX, 4'],
  ['Il principio è la parte più importante di ogni lavoro.', 'lavoro', 'Platone', 'Repubblica, II, 377a'],
  ['La prima e la migliore delle vittorie è vincere se stessi.', 'disciplina', 'Platone', 'Leggi, I, 626e'],
  ['Una vita senza ricerca non è degna di essere vissuta.', 'studio', 'Platone', 'Apologia di Socrate, 38a'],
  ['Davanti alla virtù gli dèi immortali hanno posto il sudore.', 'lavoro', 'Esiodo', 'Le opere e i giorni, 289'],
  ['Se aggiungi poco al poco, e lo fai spesso, presto anche questo diventerà grande.', 'costanza', 'Esiodo', 'Le opere e i giorni, 361'],
  ['Il carattere di un uomo è il suo destino.', 'disciplina', 'Eraclito', 'frammento 119 Diels-Kranz'],
  ['La mente non ha bisogno, come un vaso, di essere riempita, ma come legna di una scintilla che la accenda.', 'studio', 'Plutarco', 'L\'arte di ascoltare, 18'],

  // ---------------------------------------------------------------- Latini
  ['Chi ha cominciato è a metà dell\'opera: osa essere saggio, comincia!', 'disciplina', 'Orazio', 'Epistole, I, 2, 40'],
  ['Cogli il giorno, e fidati il meno possibile del domani.', 'disciplina', 'Orazio', 'Odi, I, 11'],
  ['C\'è una misura nelle cose.', 'corpo-mente', 'Orazio', 'Satire, I, 1, 106'],
  ['La goccia scava la pietra.', 'costanza', 'Ovidio', 'Epistole dal Ponto, IV, 10, 5'],
  ['Resisti e tieni duro: un giorno questo dolore ti sarà utile.', 'ripartenza', 'Ovidio', 'Amori, III, 11, 7'],
  ['Concediti riposo: il campo che ha riposato restituisce con generosità ciò che gli è stato affidato.', 'corpo-mente', 'Ovidio', 'L\'arte di amare, II, 351'],
  ['Il lavoro ostinato vince ogni cosa.', 'lavoro', 'Virgilio', 'Georgiche, I, 145'],
  ['Possono, perché credono di potere.', 'ripartenza', 'Virgilio', 'Eneide, V, 231'],
  ['Forse un giorno ci farà piacere ricordare anche questo.', 'ripartenza', 'Virgilio', 'Eneide, I, 203'],
  ['Il tempo fugge, e non torna indietro.', 'disciplina', 'Virgilio', 'Georgiche, III, 284'],
  ['L\'amore vince tutto.', 'relazioni', 'Virgilio', 'Bucoliche, X, 69'],
  ['L\'abitudine è quasi una seconda natura.', 'costanza', 'Cicerone', 'Il sommo bene e il sommo male, V, 74'],
  ['L\'esercizio e la moderazione possono conservare anche in vecchiaia qualcosa del vigore di un tempo.', 'corpo-mente', 'Cicerone', 'La vecchiaia (Catone il Maggiore)'],

  // ---------------------------------------------------------------- Dante e italiani
  ['Fatti non foste a viver come bruti, ma per seguir virtute e canoscenza.', 'studio', 'Dante Alighieri', 'Inferno, XXVI, 119–120'],
  ['Omai convien che tu così ti spoltre, disse \'l maestro; ché, seggendo in piuma, in fama non si vien, né sotto coltre.', 'disciplina', 'Dante Alighieri', 'Inferno, XXIV, 46–48'],
  ['Vien dietro a me, e lascia dir le genti: sta come torre ferma, che non crolla già mai la cima per soffiar di venti.', 'costanza', 'Dante Alighieri', 'Purgatorio, V, 13–15'],
  ['Non fa scïenza, sanza lo ritenere, avere inteso.', 'studio', 'Dante Alighieri', 'Paradiso, V, 41–42'],
  ['Ché perder tempo a chi più sa più spiace.', 'disciplina', 'Dante Alighieri', 'Purgatorio, III, 78'],
  ['Amor, ch\'a nullo amato amar perdona.', 'relazioni', 'Dante Alighieri', 'Inferno, V, 103'],
  ['Come il ferro arrugginisce senza esercizio e l\'acqua si guasta ferma, così l\'ingegno senza esercizio si guasta.', 'studio', 'Leonardo da Vinci', 'Codice Atlantico'],
  ['Come una giornata bene spesa dà lieto dormire, così una vita bene usata dà lieto morire.', 'disciplina', 'Leonardo da Vinci', 'Codice Trivulziano'],
  ['La sapienza è figliola della sperienza.', 'studio', 'Leonardo da Vinci', 'Codice Forster III'],
  ['Non si può avere maggiore né minore signoria che quella di se medesimo.', 'disciplina', 'Leonardo da Vinci', 'Codice H'],
  ['Tristo è quel discepolo che non avanza il suo maestro.', 'studio', 'Leonardo da Vinci', 'Codice Forster III'],
  ['L\'acqua che tocchi de\' fiumi è l\'ultima di quella che andò e la prima di quella che viene: così il tempo presente.', 'disciplina', 'Leonardo da Vinci', 'Codice Trivulziano'],
  ['La fortuna è arbitra della metà delle azioni nostre, ma lascia governare l\'altra metà, o quasi, a noi.', 'lavoro', 'Niccolò Machiavelli', 'Il Principe, XXV'],

  // ---------------------------------------------------------------- Moderni di pubblico dominio
  ['Non basta sapere, bisogna anche applicare; non basta volere, bisogna anche fare.', 'lavoro', 'Johann Wolfgang von Goethe', 'Massime e riflessioni'],
  ['Il talento si forma nella quiete, il carattere nella corrente del mondo.', 'relazioni', 'Johann Wolfgang von Goethe', 'Torquato Tasso, I, 2'],
  ['Ciò che hai ereditato dai padri, riconquistalo, se vuoi possederlo davvero.', 'studio', 'Johann Wolfgang von Goethe', 'Faust, parte prima'],
  ['Chi ha un perché per vivere sopporta quasi ogni come.', 'ripartenza', 'Friedrich Nietzsche', 'Crepuscolo degli idoli, Sentenze e frecce, 12'],
  ['Ciò che non mi uccide mi rende più forte.', 'ripartenza', 'Friedrich Nietzsche', 'Crepuscolo degli idoli, Sentenze e frecce, 8'],
  ['Abbi il coraggio di servirti della tua intelligenza.', 'studio', 'Immanuel Kant', 'Risposta alla domanda: che cos\'è l\'Illuminismo?'],
  ['Tutte le cose eccellenti sono tanto difficili quanto rare.', 'costanza', 'Baruch Spinoza', 'Etica, V, proposizione 42, scolio'],
  ['Il cuore ha le sue ragioni, che la ragione non conosce.', 'relazioni', 'Blaise Pascal', 'Pensieri'],
  ['La parola è per metà di chi parla e per metà di chi ascolta.', 'relazioni', 'Michel de Montaigne', 'Saggi, III, 13'],
  ['Il guadagno del nostro studio è esserne diventati migliori e più saggi.', 'studio', 'Michel de Montaigne', 'Saggi, I, 26'],
  ['Ben fatto è meglio di ben detto.', 'lavoro', 'Benjamin Franklin', 'Poor Richard\'s Almanack, 1737'],
  ['Il tempo perduto non si ritrova più.', 'disciplina', 'Benjamin Franklin', 'Poor Richard\'s Almanack, 1748'],
  ['Ami la vita? Allora non sprecare il tempo, perché è la stoffa di cui è fatta la vita.', 'disciplina', 'Benjamin Franklin', 'Poor Richard\'s Almanack, 1746'],
  ['Un albero che riempie un abbraccio nasce da un germoglio sottile; un viaggio di mille miglia comincia da sotto i piedi.', 'costanza', 'Laozi', 'Daodejing, 64'],
  ['Imparare senza riflettere è fatica sprecata; riflettere senza imparare è pericoloso.', 'studio', 'Confucio', 'Dialoghi, II, 15'],
  ['Quando vedi una persona di valore, pensa a come eguagliarla.', 'studio', 'Confucio', 'Dialoghi, IV, 17'],
  ['Non è forse un piacere imparare qualcosa e metterlo in pratica al momento giusto?', 'studio', 'Confucio', 'Dialoghi, I, 1'],
  ['Ciò che non vuoi sia fatto a te, non farlo agli altri.', 'relazioni', 'Confucio', 'Dialoghi, XV, 24'],
  ['La persona saggia è lenta nelle parole e pronta nelle azioni.', 'lavoro', 'Confucio', 'Dialoghi, IV, 24'],

  // ---------------------------------------------------------------- Passo (originali, senza autore)
  // disciplina
  ['Non serve aver voglia. Serve cominciare: la voglia arriva dopo.', 'disciplina'],
  ['La disciplina è ricordarti cosa vuoi davvero quando la stanchezza dice il contrario.', 'disciplina'],
  ['Fai la cosa piccola adesso. Quella grande si costruisce così.', 'disciplina'],
  ['Il telefono può aspettare cinque minuti. Il tuo obiettivo no.', 'disciplina'],
  ['Decidi stasera cosa farai domani. Domattina devi solo farlo.', 'disciplina'],
  ['Prima il difficile, poi il resto: la giornata diventa in discesa.', 'disciplina'],
  ['Non rinegoziare con te: hai già deciso ieri.', 'disciplina'],
  ['Una cosa alla volta, fatta bene, batte dieci cose fatte a metà.', 'disciplina'],
  ['Andare a letto sapendo di aver fatto la tua parte: è questo il premio.', 'disciplina'],
  ['Le giornate normali, messe in fila, sono quelle che ti cambiano.', 'disciplina'],
  // costanza
  ['Non devi essere eccezionale oggi. Devi solo esserci.', 'costanza'],
  ['La costanza è noiosa finché non vedi il risultato. Poi è la cosa più bella che hai.', 'costanza'],
  ['Pochi minuti ogni giorno valgono più di molte ore ogni tanto.', 'costanza'],
  ['Un giorno fatto piano tiene in piedi la serie meglio di un giorno saltato.', 'costanza'],
  ['La voglia va e viene. L\'orario fisso resta.', 'costanza'],
  ['Ripetere non è monotonia: è il modo in cui le cose diventano tue.', 'costanza'],
  ['Il progresso vero è lento. Per questo pochi lo vedono, e pochi ci arrivano.', 'costanza'],
  ['Un giorno sembra niente. Trecentosessantacinque giorni sono una persona nuova.', 'costanza'],
  ['Tra un anno conterà anche quello che fai stasera.', 'costanza'],
  ['Anche un martedì qualsiasi conta come un giorno intero.', 'costanza'],
  // studio
  ['Capire una cosa davvero vale più che averne lette dieci.', 'studio'],
  ['Prova a spiegarlo ad alta voce: dove ti blocchi, lì c\'è da ripassare.', 'studio'],
  ['Studiare è allenare la testa: fa fatica, e poi ti rende più forte.', 'studio'],
  ['Venticinque minuti senza distrazioni valgono più di due ore con il telefono vicino.', 'studio'],
  ['Le domande che ti fai valgono più delle risposte che trovi.', 'studio'],
  ['La curiosità è il miglior professore che avrai mai.', 'studio'],
  ['Non studiare per il voto. Studia per la persona che diventi studiando.', 'studio'],
  ['Ogni pagina capita è un mattone che nessuno ti può togliere.', 'studio'],
  // ripartenza
  ['Una giornata storta non cancella i progressi. Riparti da un solo task.', 'ripartenza'],
  ['Un giorno mancato capita. È il giorno dopo a dire com\'è andata davvero.', 'ripartenza'],
  ['Una caduta è un giorno. Non diventa una settimana se domani ci sei.', 'ripartenza'],
  ['Oggi non devi recuperare tutto. Devi solo ricominciare.', 'ripartenza'],
  ['Il giorno migliore per ripartire è quello in cui non ne hai voglia.', 'ripartenza'],
  ['Anche le giornate brutte finiscono. Domani il conto riparte da zero.', 'ripartenza'],
  ['Sbagliare non ti definisce. Quello che fai dopo, sì.', 'ripartenza'],
  ['Ricominciare non è tornare indietro: è partire con più esperienza.', 'ripartenza'],
  ['Parlati come parleresti a un amico che ci sta provando.', 'ripartenza'],
  ['Non serve una settimana perfetta. Serve il prossimo passo.', 'ripartenza'],
  ['Ieri è andata così. Oggi è un foglio bianco.', 'ripartenza'],
  ['Un errore ti dice dove guardare, non chi sei.', 'ripartenza'],
  // lavoro
  ['Un cliente contento è il miglior biglietto da visita.', 'lavoro'],
  ['Consegna una prima versione: migliorarla è più facile che cominciarla.', 'lavoro'],
  ['La qualità sta nei dettagli che nessuno nota, finché mancano.', 'lavoro'],
  ['Il lavoro di oggi è la reputazione di domani.', 'lavoro'],
  ['Finisci quello che hai cominciato prima di cominciare altro.', 'lavoro'],
  ['Ogni progetto grande è una lista di cose piccole fatte con cura.', 'lavoro'],
  ['Rispondi a quella mail adesso: tra un\'ora peserà il doppio.', 'lavoro'],
  ['Costruire qualcosa di tuo è fatica che restituisce.', 'lavoro'],
  ['Le scadenze non si temono: si pianificano.', 'lavoro'],
  ['Mostra il lavoro, non solo l\'idea.', 'lavoro'],
  // corpo e mente
  ['Il corpo che alleni oggi è quello che ti porterà domani.', 'corpo-mente'],
  ['Dormire bene non è perdere tempo: è prepararsi a usarlo.', 'corpo-mente'],
  ['Un allenamento breve è infinitamente meglio di nessun allenamento.', 'corpo-mente'],
  ['Quando la testa è piena, muovi il corpo.', 'corpo-mente'],
  ['Riposare non è arrendersi. È ricaricarsi per ripartire.', 'corpo-mente'],
  ['Prenditi cura di te: sei l\'unico posto in cui vivrai per sempre.', 'corpo-mente'],
  ['Divertirsi non è tempo rubato: è benzina.', 'corpo-mente'],
  ['Respira. Una cosa alla volta.', 'corpo-mente'],
  ['Stanco non vuol dire finito. Vuol dire che hai dato.', 'corpo-mente'],
  ['Bevi un bicchiere d\'acqua, apri la finestra, poi decidi.', 'corpo-mente'],
  // relazioni
  ['Il tempo che dai a chi ami non si recupera dopo: si dà adesso.', 'relazioni'],
  ['Essere presenti vale più di qualsiasi regalo.', 'relazioni'],
  ['Metti giù il telefono quando sei con qualcuno: è il regalo più semplice.', 'relazioni'],
  ['Le persone giuste ti fanno sentire più te, non meno.', 'relazioni'],
  ['Un messaggio gentile costa dieci secondi e può cambiare una giornata.', 'relazioni'],
  ['Ascoltare davvero è una forma di rispetto.', 'relazioni'],
  ['Dire grazie non è mai di troppo.', 'relazioni'],
  ['Chi ti vuole bene vuole vederti crescere. Lascia che ti veda.', 'relazioni'],
  ['Una serata insieme senza fretta vale più di cento piani rimandati.', 'relazioni'],
  ['Le relazioni si coltivano come le abitudini: un po\' ogni giorno.', 'relazioni'],
];

export const FRASI: Frase[] = RIGHE.map(([testo, tema, autore, fonte], i) => ({
  id: `b:${String(i + 1).padStart(3, '0')}`,
  testo,
  tema,
  autore,
  fonte,
}));

export const TEMI: Array<{ tema: TemaFrase; nome: string }> = [
  { tema: 'disciplina', nome: 'Disciplina' },
  { tema: 'costanza', nome: 'Costanza' },
  { tema: 'studio', nome: 'Studio' },
  { tema: 'ripartenza', nome: 'Ripartenza' },
  { tema: 'lavoro', nome: 'Lavoro' },
  { tema: 'corpo-mente', nome: 'Corpo e mente' },
  { tema: 'relazioni', nome: 'Relazioni' },
];

/** Hash stabile di una stringa (FNV-1a). */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Frase del giorno: deterministica (la stessa per tutto il giorno), diversa da un giorno
 * all'altro. `scarto` è quante volte si è toccato "Cambia".
 */
export function fraseDelGiorno<T extends { id: string }>(giorno: string, pool: T[], scarto = 0): T | undefined {
  if (pool.length === 0) return undefined;
  const i = (hash(giorno) + scarto * 7919) % pool.length;
  return pool[i];
}

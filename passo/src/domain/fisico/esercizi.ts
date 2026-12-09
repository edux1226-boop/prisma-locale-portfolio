/**
 * Catalogo degli esercizi: nome, di quanto si sale di peso, una riga di tecnica e le
 * alternative quando la macchina è occupata o manca. Lo storico segue la chiave.
 */

export interface InfoEsercizio {
  nome: string;
  /** Il salto di peso più piccolo che ha senso (kg). */
  passoKg: number;
  /** Il peso si legge per manubrio. */
  perManubrio?: boolean;
  /** Si fa a corpo libero: il peso è zavorra facoltativa. */
  corpoLibero?: boolean;
  tecnica: string;
  alternative: string[];
}

export const ESERCIZI: Record<string, InfoEsercizio> = {
  squat: {
    nome: 'Squat con bilanciere',
    passoKg: 2.5,
    tecnica: 'Piedi alla larghezza delle spalle, scendi finché le cosce sono parallele, schiena neutra.',
    alternative: ['hack-squat', 'leg-press', 'goblet-squat'],
  },
  'hack-squat': {
    nome: 'Hack squat',
    passoKg: 5,
    tecnica: 'Schiena appoggiata, scendi in controllo e spingi con tutto il piede.',
    alternative: ['squat', 'leg-press'],
  },
  'goblet-squat': {
    nome: 'Goblet squat con manubrio',
    passoKg: 2,
    tecnica: 'Manubrio al petto, gomiti dentro le ginocchia in basso, busto alto.',
    alternative: ['squat', 'leg-press'],
  },
  panca: {
    nome: 'Panca piana con bilanciere',
    passoKg: 2.5,
    tecnica: 'Scapole strette e basse, il bilanciere tocca il petto sotto i capezzoli, piedi a terra.',
    alternative: ['panca-manubri', 'chest-press'],
  },
  'panca-manubri': {
    nome: 'Panca piana con manubri',
    passoKg: 2,
    perManubrio: true,
    tecnica: 'Manubri che scendono ai lati del petto, gomiti a 45°.',
    alternative: ['panca', 'chest-press'],
  },
  'chest-press': {
    nome: 'Chest press alla macchina',
    passoKg: 5,
    tecnica: 'Sedile con le maniglie all\'altezza del petto, spingi senza staccare le scapole.',
    alternative: ['panca', 'panca-manubri'],
  },
  'rematore-manubrio': {
    nome: 'Rematore con manubrio',
    passoKg: 2,
    perManubrio: true,
    tecnica: 'Una mano e un ginocchio sulla panca, tira il gomito verso il fianco.',
    alternative: ['pulley', 'rematore-macchina'],
  },
  'rematore-bilanciere': {
    nome: 'Rematore con bilanciere',
    passoKg: 2.5,
    tecnica: 'Busto inclinato a 45°, schiena ferma, tira all\'ombelico.',
    alternative: ['rematore-macchina', 'rematore-manubrio', 'pulley'],
  },
  'rematore-macchina': {
    nome: 'Rematore alla macchina con petto appoggiato',
    passoKg: 5,
    tecnica: 'Petto sull\'appoggio, tira portando indietro le scapole.',
    alternative: ['rematore-bilanciere', 'pulley'],
  },
  pulley: {
    nome: 'Pulley basso',
    passoKg: 5,
    tecnica: 'Busto fermo, tira il triangolo verso l\'ombelico e apri il petto.',
    alternative: ['rematore-manubrio', 'rematore-macchina'],
  },
  'lento-manubri': {
    nome: 'Lento con manubri da seduto',
    passoKg: 2,
    perManubrio: true,
    tecnica: 'Schienale quasi verticale, spingi sopra la testa senza inarcare la schiena.',
    alternative: ['military', 'shoulder-press'],
  },
  military: {
    nome: 'Military press con bilanciere',
    passoKg: 2.5,
    tecnica: 'In piedi, glutei e addome stretti, il bilanciere passa vicino al viso.',
    alternative: ['lento-manubri', 'shoulder-press'],
  },
  'shoulder-press': {
    nome: 'Shoulder press alla macchina',
    passoKg: 5,
    tecnica: 'Maniglie all\'altezza delle spalle, spingi senza bloccare i gomiti.',
    alternative: ['lento-manubri', 'military'],
  },
  'stacco-rumeno': {
    nome: 'Stacco rumeno',
    passoKg: 2.5,
    tecnica: 'Ginocchia appena piegate, spingi il bacino indietro e scendi finché senti i femorali.',
    alternative: ['stacco', 'hip-thrust'],
  },
  stacco: {
    nome: 'Stacco da terra',
    passoKg: 5,
    tecnica: 'Bilanciere sopra metà piede, schiena neutra, spingi il pavimento.',
    alternative: ['stacco-rumeno'],
  },
  'lat-machine': {
    nome: 'Lat machine',
    passoKg: 5,
    tecnica: 'Presa poco più larga delle spalle, tira la sbarra al mento portando giù i gomiti.',
    alternative: ['trazioni', 'lat-presa-neutra'],
  },
  'lat-presa-neutra': {
    nome: 'Lat machine presa neutra',
    passoKg: 5,
    tecnica: 'Triangolo stretto, tira al petto alto, busto appena indietro.',
    alternative: ['lat-machine', 'trazioni'],
  },
  trazioni: {
    nome: 'Trazioni alla sbarra',
    passoKg: 2.5,
    corpoLibero: true,
    tecnica: 'Parti dalle braccia tese, mento sopra la sbarra. Il peso è la zavorra: 0 se a corpo libero.',
    alternative: ['lat-machine', 'lat-presa-neutra'],
  },
  'panca-inclinata-manubri': {
    nome: 'Panca inclinata con manubri',
    passoKg: 2,
    perManubrio: true,
    tecnica: 'Panca a 30°, manubri che scendono ai lati del petto alto.',
    alternative: ['panca-inclinata', 'chest-press'],
  },
  'panca-inclinata': {
    nome: 'Panca inclinata con bilanciere',
    passoKg: 2.5,
    tecnica: 'Panca a 30°, il bilanciere tocca il petto alto.',
    alternative: ['panca-inclinata-manubri', 'chest-press'],
  },
  'leg-press': {
    nome: 'Leg press',
    passoKg: 10,
    tecnica: 'Piedi a metà pedana, scendi finché il bacino resta appoggiato.',
    alternative: ['hack-squat', 'goblet-squat'],
  },
  'leg-curl': {
    nome: 'Leg curl',
    passoKg: 2.5,
    tecnica: 'Fianchi fermi sul sedile, piega fino in fondo e torna in controllo.',
    alternative: ['stacco-rumeno'],
  },
  'leg-extension': {
    nome: 'Leg extension',
    passoKg: 2.5,
    tecnica: 'Stendi le gambe, fermati un attimo in alto, scendi lento.',
    alternative: ['leg-press'],
  },
  bulgaro: {
    nome: 'Squat bulgaro con manubri',
    passoKg: 2,
    perManubrio: true,
    tecnica: 'Piede dietro sulla panca, scendi dritto finché il ginocchio sfiora terra.',
    alternative: ['affondi', 'leg-press'],
  },
  affondi: {
    nome: 'Affondi camminati con manubri',
    passoKg: 2,
    perManubrio: true,
    tecnica: 'Passi lunghi, busto alto, il ginocchio dietro sfiora terra. Ripetizioni per gamba.',
    alternative: ['bulgaro', 'leg-press'],
  },
  'hip-thrust': {
    nome: 'Hip thrust con bilanciere',
    passoKg: 5,
    tecnica: 'Spalle sulla panca, spingi il bacino in alto e stringi i glutei un secondo.',
    alternative: ['stacco-rumeno', 'leg-press'],
  },
  'face-pull': {
    nome: 'Face pull ai cavi',
    passoKg: 2.5,
    tecnica: 'Corda all\'altezza degli occhi, tira verso il viso aprendo i gomiti.',
    alternative: ['alzate-posteriori'],
  },
  'alzate-posteriori': {
    nome: 'Alzate posteriori con manubri',
    passoKg: 1,
    perManubrio: true,
    tecnica: 'Busto inclinato, apri le braccia guidando con i gomiti.',
    alternative: ['face-pull'],
  },
  'alzate-laterali': {
    nome: 'Alzate laterali con manubri',
    passoKg: 1,
    perManubrio: true,
    tecnica: 'Gomiti appena piegati, sali fino all\'altezza delle spalle, scendi lento.',
    alternative: ['alzate-laterali-cavi'],
  },
  'alzate-laterali-cavi': {
    nome: 'Alzate laterali ai cavi',
    passoKg: 1.25,
    tecnica: 'Cavo dal basso, un braccio alla volta, sali fino alla spalla.',
    alternative: ['alzate-laterali'],
  },
  'croci-cavi': {
    nome: 'Croci ai cavi',
    passoKg: 2.5,
    tecnica: 'Gomiti morbidi, porta le mani una verso l\'altra davanti al petto.',
    alternative: ['croci-macchina', 'dip'],
  },
  'croci-macchina': {
    nome: 'Pectoral machine',
    passoKg: 5,
    tecnica: 'Braccia aperte all\'altezza del petto, chiudi senza far toccare le maniglie.',
    alternative: ['croci-cavi'],
  },
  dip: {
    nome: 'Dip alle parallele',
    passoKg: 2.5,
    corpoLibero: true,
    tecnica: 'Busto appena in avanti, scendi finché le spalle arrivano ai gomiti. Il peso è la zavorra.',
    alternative: ['croci-cavi', 'panca-manubri'],
  },
  'curl-manubri': {
    nome: 'Curl con manubri',
    passoKg: 1,
    perManubrio: true,
    tecnica: 'Gomiti fermi ai fianchi, ruota il polso salendo.',
    alternative: ['curl-bilanciere', 'curl-cavi'],
  },
  'curl-bilanciere': {
    nome: 'Curl con bilanciere EZ',
    passoKg: 2.5,
    tecnica: 'Gomiti fermi, niente slancio con la schiena.',
    alternative: ['curl-manubri', 'curl-cavi'],
  },
  'curl-cavi': {
    nome: 'Curl ai cavi',
    passoKg: 2.5,
    tecnica: 'Gomiti fermi, stringi in alto un attimo.',
    alternative: ['curl-manubri'],
  },
  'curl-martello': {
    nome: 'Curl a martello',
    passoKg: 1,
    perManubrio: true,
    tecnica: 'Presa neutra, pollici in alto, gomiti fermi.',
    alternative: ['curl-manubri'],
  },
  pushdown: {
    nome: 'Push-down ai cavi',
    passoKg: 2.5,
    tecnica: 'Gomiti incollati ai fianchi, stendi le braccia fino in fondo.',
    alternative: ['french-press', 'estensioni-cavi'],
  },
  'french-press': {
    nome: 'French press con bilanciere EZ',
    passoKg: 2.5,
    tecnica: 'Da sdraiato, porta il bilanciere verso la fronte muovendo solo gli avambracci.',
    alternative: ['pushdown', 'estensioni-cavi'],
  },
  'estensioni-cavi': {
    nome: 'Estensioni sopra la testa ai cavi',
    passoKg: 2.5,
    tecnica: 'Di spalle al cavo, gomiti vicino alla testa, stendi in avanti.',
    alternative: ['pushdown', 'french-press'],
  },
  'crunch-cavi': {
    nome: 'Crunch ai cavi',
    passoKg: 2.5,
    tecnica: 'In ginocchio, arrotola il busto portando i gomiti verso le ginocchia.',
    alternative: ['leg-raise', 'ab-wheel'],
  },
  'leg-raise': {
    nome: 'Leg raise alla sbarra',
    passoKg: 1,
    corpoLibero: true,
    tecnica: 'Appeso, porta le ginocchia (o le gambe tese) verso il petto senza dondolare.',
    alternative: ['crunch-cavi', 'ab-wheel'],
  },
  'ab-wheel': {
    nome: 'Ruota per addominali',
    passoKg: 1,
    corpoLibero: true,
    tecnica: 'Dalle ginocchia, allunga in avanti con la schiena neutra e torna.',
    alternative: ['crunch-cavi', 'leg-raise'],
  },
  calf: {
    nome: 'Calf raise in piedi',
    passoKg: 5,
    tecnica: 'Sali sulle punte, fermati un secondo in alto, scendi fino in fondo.',
    alternative: ['calf-leg-press'],
  },
  'calf-leg-press': {
    nome: 'Calf alla leg press',
    passoKg: 10,
    tecnica: 'Solo le punte sulla pedana, spingi e scendi in allungamento.',
    alternative: ['calf'],
  },
};

export function infoEsercizio(chiave: string): InfoEsercizio {
  return ESERCIZI[chiave] ?? { nome: chiave, passoKg: 2.5, tecnica: '', alternative: [] };
}

/** Arrotonda al salto di peso dell'esercizio, verso il basso: meglio un filo leggeri. */
export function arrotondaPeso(kg: number, passo: number): number {
  if (kg <= 0) return 0;
  const n = Math.floor(kg / passo + 1e-9) * passo;
  return Math.round(n * 100) / 100;
}

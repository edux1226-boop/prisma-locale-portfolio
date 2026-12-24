/* La serranda. Una sola fonte di verità: la posizione dello scorrimento.
   Il pulsante non anima la serranda, fa scorrere la pagina: così mano, rotella
   e pulsante muovono la stessa cosa e si può sempre tornare indietro. */
import { codice, movimento, wa } from './sito.js';

const TIPI = {
  ristorante: { nome: 'ristorante', tinta: 'rosso', font: '400 100px "Abril Fatface"', voci: ['Il menu', 'Orari', 'Dove siamo'], frase: "Qui una frase che dice com'è mangiare da te.", azione: 'Prenota un tavolo' },
  bar: { nome: 'bar', tinta: 'giallo', font: '700 100px "Oswald"', maiuscolo: true, voci: ['Cosa si beve', 'Serate', 'Dove siamo'], frase: 'Qui la serata di sabato, già da lunedì.', azione: 'Scrivici su WhatsApp' },
  palestra: { nome: 'palestra', tinta: 'verde', font: '900 100px "Archivo Expanded"', maiuscolo: true, voci: ['Corsi', 'Orari', 'Prezzi'], frase: "Qui il motivo per venire anche a novembre.", azione: 'Prova una lezione' },
  salone: { nome: 'salone', tinta: 'viola', font: 'italic 500 100px "Bodoni Moda"', voci: ['Trattamenti', 'Prezzi', 'Orari'], frase: 'Qui le mani, le foto e i lavori tuoi.', azione: 'Prenota un appuntamento' },
  bb: { nome: 'B&B', tinta: 'ciano', font: '800 100px "Shippori Mincho"', voci: ['Le camere', 'Come arrivare', 'Cosa vedere'], frase: 'Qui quello che si vede aprendo la finestra.', azione: "Chiedi se c'è posto" },
  altro: { nome: 'attività', tinta: 'blu', font: '400 100px "Newsreader Display"', voci: ['Cosa facciamo', 'Orari', 'Dove siamo'], frase: 'Qui quello che sai fare meglio, detto semplice.', azione: 'Chiamaci adesso' },
};

/* Figure a due toni, disegnate con forme semplici. --o è l'ombra della tinta, --l la luce. */
const cerchio = (r, c, x = 50, y = 50) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const O = 'color-mix(in oklab, var(--tinta) 78%, #0A0F24)';
const L = 'color-mix(in oklab, var(--tinta) 45%, #FBF8F1)';
const FIGURE = {
  ristorante: cerchio(48, L) + cerchio(34, '#FBF8F1') + cerchio(33, L),
  bar: `<path d="M22 14h56l-7 84H29Z" fill="${L}"/><path d="M24.3 38h51.4l-5 58H29.3Z" fill="color-mix(in oklab, var(--tinta) 45%, #FF7A1A)"/><path d="M19 22a9 9 0 0 1 12-12 12 12 0 0 1 20-3 11 11 0 0 1 18 3 9 9 0 0 1 12 12q-1 9-9 7-4 9-13 4-6 6-13 0-8 5-13-2-13 2-14-9Z" fill="#FBF8F1"/>`,
  palestra: cerchio(48, O) + cerchio(40, 'var(--tinta)') + cerchio(38.5, O) + cerchio(17, L) + cerchio(5, 'var(--notte)'),
  salone: `<ellipse cx="54" cy="46" rx="34" ry="46" fill="${O}"/><ellipse cx="54" cy="46" rx="30.5" ry="42.5" fill="${L}"/><path d="M34 74 66 8q12 8 16 22L52 87q-11-3-18-13Z" fill="#FBF8F1" opacity=".65"/>`,
  bb: `<path d="M16 100V46a34 34 0 0 1 68 0v54Z" fill="${L}"/><clipPath id="arco"><path d="M20 100V46a30 30 0 0 1 60 0v54Z"/></clipPath><g clip-path="url(#arco)"><path d="M0 0h100v100H0Z" fill="#FBF8F1"/><circle cx="58" cy="60" r="14" fill="var(--s-arancio)"/><path d="M0 62h100v40H0Z" fill="${O}"/></g><path d="M48.5 14h3v86h-3Z" fill="${L}"/>`,
  altro: `<path d="M12 40 22 8h56l10 32Z" fill="${L}"/><path d="M12 40h76a9.5 9.5 0 0 1-19 0 9.5 9.5 0 0 1-19 0 9.5 9.5 0 0 1-19 0 9.5 9.5 0 0 1-19 0Z" fill="${O}"/><path d="M18 56h64v44H18Z" fill="${L}"/><path d="M26 64h26v26H26ZM60 64h14v36H60Z" fill="${O}"/>`,
};

/* Porta la scena a 0 (chiusa) o 1 (aperta). La versione giusta la sceglie initScena. */
let vaiA = () => {};

const tela = document.createElement('canvas').getContext('2d');

/* Divide il nome in 1, 2 o 3 righe e sceglie la combinazione che riempie meglio lo spazio. */
function componi(el, nome, tipo, passo = 1) {
  const stile = getComputedStyle(el);
  const largo = el.clientWidth - parseFloat(stile.paddingLeft) * 2;
  // Lo spazio si misura vuoto: il nome già scritto non deve allargare la sua riga.
  el.replaceChildren();
  const alto = el.clientHeight - parseFloat(stile.paddingTop) * 2;
  if (largo <= 0 || alto <= 0) { el.textContent = nome; return; }
  const { font, maiuscolo } = TIPI[tipo];
  tela.font = font;
  const misura = (t) => tela.measureText(maiuscolo ? t.toUpperCase() : t).width / 100;
  const parole = nome.split(/\s+/).filter(Boolean);
  let meglio = { corpo: 0, righe: [nome] };
  const prova = (righe) => {
    const corpo = Math.min(largo / Math.max(...righe.map(misura)) * 0.97, alto / (righe.length * passo * 1.08), 300);
    // Una riga in più deve guadagnarsi il posto: almeno un quinto di corpo in più.
    if (corpo > meglio.corpo * (righe.length > meglio.righe.length ? 1.2 : 1)) meglio = { corpo, righe };
  };
  const n = parole.length;
  prova([parole.join(' ')]);
  for (let i = 1; i < n; i += 1) {
    prova([parole.slice(0, i).join(' '), parole.slice(i).join(' ')]);
    for (let j = i + 1; j < n; j += 1) prova([parole.slice(0, i).join(' '), parole.slice(i, j).join(' '), parole.slice(j).join(' ')]);
  }
  el.style.fontSize = `${meglio.corpo.toFixed(1)}px`;
  el.replaceChildren(...meglio.righe.flatMap((r, i) => {
    const s = document.createElement('span');
    s.textContent = r;
    return i ? [' ', s] : [s];
  }));
}

export function initScena() {
  const scena = document.querySelector('[data-scena]');
  if (!scena) return;
  const $ = (s) => scena.querySelector(s);
  const dietro = $('[data-dietro]');
  const serranda = $('[data-serranda]');
  const luce = $('[data-luce]');
  const tel = $('[data-tel]');
  const piede = $('.striscia');
  const campoTipo = $('[data-p-tipo]');
  const campoNome = $('[data-p-nome]');
  const striscia = $('[data-striscia]');
  const linkWa = $('[data-wa-bozza]');
  $('[data-tel-schermo]').append($('[data-bozza]').cloneNode(true));
  let tintaScelta = null;

  const nome = () => campoNome.value.replace(/\s+/g, ' ').trim();
  const impagina = () => {
    const t = campoTipo.value;
    dietro.querySelectorAll('[data-b="nome"]').forEach((el) => {
      componi(el, nome() || 'Il tuo locale', t, parseFloat(getComputedStyle(el).lineHeight) / parseFloat(getComputedStyle(el).fontSize));
    });
  };

  function scrivi() {
    const t = campoTipo.value;
    const dati = TIPI[t];
    const tinta = tintaScelta || dati.tinta;
    dietro.dataset.tipo = t;
    dietro.style.setProperty('--tinta', `var(--s-${tinta})`);
    const spunta = $(`[name="tinta"][value="${tinta}"]`);
    if (spunta) spunta.checked = true;
    const metti = (k, v) => dietro.querySelectorAll(`[data-b="${k}"]`).forEach((el) => { el.textContent = v; });
    dati.voci.forEach((v, i) => metti(`v${i + 1}`, v));
    metti('frase', dati.frase);
    metti('azione', dati.azione);
    dietro.querySelectorAll('[data-b="figura"]').forEach((el) => { el.innerHTML = `<svg viewBox="0 0 100 100">${FIGURE[t]}</svg>`; });
    impagina();
    document.fonts?.load(dati.font, nome() || 'Il tuo locale').then(impagina);

    const n = nome();
    linkWa.href = wa(n
      ? `Ciao, ho provato la bozza sul vostro sito [${codice}]. Il mio locale si chiama ${n} (${dati.nome}). Vorrei vedere come verrebbe il sito vero.`
      : `Ciao, ho provato la bozza sul vostro sito [${codice}]. Vorrei vedere come verrebbe il sito del mio locale. Si chiama: `);
    const locale = document.querySelector('[data-m-locale]');
    if (locale && n && !locale.dataset.toccato) locale.value = n;
    const mBozza = document.querySelector('[data-m-bozza]');
    if (mBozza) mBozza.value = n ? `${n}, ${dati.nome}, ${tinta}` : '';
  }
  document.querySelector('[data-m-locale]')?.addEventListener('input', (e) => { e.target.dataset.toccato = '1'; });

  const annuncia = () => {
    const n = nome();
    striscia.textContent = n
      ? `Questa è la bozza di ${n}, fatta in un secondo. Quella vera la disegniamo da zero, dopo averti ascoltato.`
      : 'Questa è una bozza fatta in un secondo. Quella vera la disegniamo da zero, dopo averti ascoltato.';
  };

  campoTipo.addEventListener('change', () => { tintaScelta = null; scrivi(); });
  campoNome.addEventListener('input', scrivi);
  $('[data-tinte]').addEventListener('change', (e) => { tintaScelta = e.target.value; scrivi(); });

  let fermaCorsa = () => {};
  $('[data-prova]').addEventListener('submit', (e) => {
    e.preventDefault();
    campoNome.blur();
    scrivi();
    annuncia();
    vaiA(1);
  });
  $('[data-richiudi]').addEventListener('click', () => vaiA(0, () => campoNome.focus({ preventScroll: true })));

  scrivi();
  let larghezza = innerWidth;
  addEventListener('resize', () => {
    // Su telefono la barra degli indirizzi cambia solo l'altezza: non si ricompone nulla.
    if (innerWidth !== larghezza || innerWidth > 900) { larghezza = innerWidth; impagina(); }
  });

  if (!movimento) {
    // Senza movimento: niente serranda che sale, si passa alla bozza qui sotto.
    impagina();
    vaiA = (p, fine) => { (p ? dietro : serranda).scrollIntoView(); fine?.(); };
    return;
  }

  /* ---- Il moto ---- */
  const bassa = matchMedia('(max-height: 519px) and (min-width: 560px)'); // telefono di lato: scena ferma
  const RIPOSO = 0.07; // la serranda non tocca mai terra: resta uno spiraglio
  const corsa = () => scena.offsetHeight - innerHeight;
  const bersaglio = () => Math.min(1, Math.max(0, (scrollY - scena.offsetTop) / corsa() / 0.78));
  let qui = -0.07; // all'arrivo è chiusa del tutto, poi si stacca
  let velocita = 0;
  let prima = 0;
  let fotogramma = 0;

  function disegna(ora) {
    if (bassa.matches) {
      [serranda, luce, tel, piede].forEach((el) => { el.style.transform = ''; });
      serranda.inert = dietro.inert = false;
      fotogramma = 0;
      return;
    }
    const dt = Math.min(0.034, prima ? (ora - prima) / 1000 : 0.016);
    prima = ora;
    // Molla quasi smorzata: la lamiera ha un peso, arriva e si assesta.
    const meta = bersaglio();
    velocita += ((meta - qui) * 150 - velocita * 22) * dt;
    qui += velocita * dt;
    const fermo = Math.abs(meta - qui) < 0.0004 && Math.abs(velocita) < 0.002;
    if (fermo) { qui = meta; velocita = 0; }
    const su = RIPOSO + qui * (1.08 - RIPOSO);
    serranda.style.transform = `translate3d(0, ${(-su * 100).toFixed(3)}%, 0)`;
    luce.style.transform = `translate3d(0, ${(su * 100).toFixed(3)}%, 0)`;
    tel.style.transform = `translate3d(0, ${((1 - Math.min(1, qui)) * 70).toFixed(2)}%, 0)`;
    piede.style.transform = `translate3d(0, ${((1 - Math.min(1, Math.max(0, (qui - 0.55) / 0.4))) * 100).toFixed(2)}%, 0)`;
    serranda.inert = qui > 0.6;
    dietro.inert = qui < 0.4;
    fotogramma = fermo ? 0 : requestAnimationFrame(disegna);
    if (fermo) prima = 0;
  }
  const sveglia = () => { if (!fotogramma) fotogramma = requestAnimationFrame(disegna); };
  addEventListener('scroll', sveglia, { passive: true });
  addEventListener('resize', sveglia);
  if (!bassa.matches) serranda.style.transform = 'translate3d(0, 0, 0)';
  setTimeout(sveglia, 350);

  /* Una serranda si tira su in due bracciate: strappo, presa, spinta lunga. */
  const bracciate = (t) => {
    const morbida = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
    return t < 0.4 ? 0.3 * morbida(t / 0.4) : 0.3 + 0.7 * morbida((t - 0.4) / 0.6);
  };
  function corri(p, fine) {
    fermaCorsa();
    if (bassa.matches) { (p ? dietro : serranda).scrollIntoView(); fine?.(); return; }
    const html = document.documentElement;
    const da = scrollY;
    const a = scena.offsetTop + corsa() * p * 0.9;
    const durata = p ? 1700 : 1000;
    let inizio = 0;
    let id = 0;
    const eventi = ['wheel', 'touchstart', 'keydown'];
    const stop = () => { cancelAnimationFrame(id); html.classList.remove('senza-scatto'); eventi.forEach((n) => removeEventListener(n, stop)); };
    const passo = (ora) => {
      inizio ||= ora;
      const t = Math.min(1, (ora - inizio) / durata);
      scrollTo(0, da + (a - da) * (p ? bracciate(t) : 1 - (1 - t) ** 4));
      if (t < 1) id = requestAnimationFrame(passo);
      else { stop(); fine?.(); }
    };
    html.classList.add('senza-scatto');
    eventi.forEach((n) => addEventListener(n, stop, { passive: true }));
    fermaCorsa = stop;
    id = requestAnimationFrame(passo);
  }
  vaiA = corri;
}

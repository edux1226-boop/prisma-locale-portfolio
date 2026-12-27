/**
 * Seconda rete di sicurezza sui testi dell'AI, indipendente da ciò che il modello dichiara:
 * se una descrizione nomina un ingrediente comune che il ristoratore non ha scritto, si scarta.
 */
// In fondo, le qualità che un cliente prenderebbe per una garanzia.
const COMMON = `acciughe aceto aglio agnello albicocca ananas anatra aragosta arachidi arancia asparagi avocado baccala bacon basilico bieta birra bottarga branzino broccoli bresaola burrata burro cacao caffe calamari cannella capperi carciofi carota ceci cetriolo champagne cheddar cime cinghiale cioccolato cipolla cocco coniglio coriandolo cozze crudo curcuma curry datteri dragoncello fagioli farro fave fegato fichi finocchio fiordilatte fontina fragole funghi gamberi gorgonzola grana granchio guanciale lamponi lardo latte lenticchie limone maiale maionese mandorle mango manzo mascarpone mela melanzane melograno menta miele mirtilli mortadella mozzarella ndujia nocciole noci olive orata origano ostriche pancetta panna parmigiano patate pecorino pepe peperoncino peperoni pera pesto pinoli piselli pistacchi polenta pollo polpo pomodoro pomodorini porcini prezzemolo prosciutto provola radicchio ragu rana ricotta robiola rosmarino rucola salame salmone salsiccia salvia scamorza scampi sedano senape sesamo soia speck spinaci stracciatella tacchino taleggio tartufo timo tofu tonno triglia uova uovo vaniglia verza vino vitello vongole wasabi yogurt zafferano zenzero zucca zucchine glutine lattosio vegano vegetariano biologico bio dop igp artigianale casereccio`.split(' ');

export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const words = (s: string) => fold(s).split(/[^a-z0-9]+/).filter(Boolean);
const root = (w: string) => w.slice(0, Math.max(4, w.length - 2));
const known = (source: string) => { const ws = words(source); return (w: string) => ws.some((x) => x.startsWith(root(w)) || (x.length > 3 && w.startsWith(root(x)))); };

export function invented(text: string, source: string, declared: string[] = []): string[] {
  const has = known(source);
  const out = new Set<string>();
  for (const w of words(text)) if (COMMON.some((c) => c === w || (w.length > 4 && root(c) === root(w))) && !has(w)) out.add(w);
  for (const d of declared) { const ws = words(d).filter((w) => w.length > 3); if (ws.length && !ws.some(has)) out.add(fold(d)); }
  const nums = new Set(source.match(/\d+/g) ?? []);
  for (const n of text.match(/\d+/g) ?? []) if (!nums.has(n)) out.add(n);
  return [...out];
}

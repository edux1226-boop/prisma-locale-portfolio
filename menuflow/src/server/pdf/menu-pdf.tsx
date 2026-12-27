import 'server-only';
import { Circle, Document, Image, Line, Page, Path, Rect, renderToBuffer, StyleSheet, Svg, Text, View } from '@react-pdf/renderer';
import type { ReactNode } from 'react';
import sharp from 'sharp';
import { ALLERGEN_KEYS, ALLERGENS, TAGS } from '@/lib/allergens';
import { contrast, inkOn, type TemplateId } from '@/lib/design';
import { LANG_LOCALE, type Lang } from '@/lib/langs';
import { tr, type SnapItem, type Snapshot } from '@/lib/menu';
import { money } from '@/lib/money';
import { readImage } from '../storage';
import { STRINGS } from '@/lib/ui-strings';
import { pdfFonts } from './fonts';

/** Tratti che distinguono i modelli anche su carta. */
const PRINT: Record<TemplateId, { center?: boolean; dots?: boolean; rule?: 'top' | 'under' | 'sides'; title: number; columns?: boolean; caps?: boolean }> = {
  minimal: { rule: 'top', title: 26 }, moderno: { title: 30, columns: true }, pizzeria: { title: 40, columns: true, dots: true },
  finedining: { center: true, title: 40 }, streetfood: { title: 34, columns: true }, pub: { rule: 'sides', title: 34, columns: true },
  sushi: { title: 32, rule: 'under' }, caffetteria: { title: 32, columns: true }, trattoria: { center: true, dots: true, title: 34 }, luxury: { rule: 'under', title: 46 },
};
const W = 595.28, M = 42;

export async function menuPdf(snap: Snapshot, opts: { lang: Lang; white: boolean; allergens: boolean }): Promise<Buffer> {
  const { restaurant: r, design: d } = snap;
  const t = STRINGS[opts.lang], p = PRINT[d.template], f = pdfFonts(d.font);
  const c = opts.white ? { bg: '#FFFFFF', text: '#161616', muted: '#5C5C5C', accent: contrast(d.colors.accent, '#FFFFFF') >= 3 ? d.colors.accent : '#161616' } : d.colors;
  const ink = contrast(c.accent, c.bg) >= 3 ? c.accent : c.text;
  const line = c.text + '40';
  const logoFile = r.logo ? await readImage(r.logo) : null;
  const logo = logoFile ? await sharp(logoFile).png().toBuffer() : null;
  // La legenda numerata è quella che i clienti trovano di solito in fondo ai menù di carta.
  const used = opts.allergens ? ALLERGEN_KEYS.filter((a) => snap.categories.some((x) => x.items.some((i) => i.allergens.includes(a)))) : [];
  const num = new Map(used.map((a, k) => [a, k + 1]));
  const s = StyleSheet.create({
    page: { backgroundColor: c.bg, color: c.text, fontFamily: f.text, fontSize: 10.5, paddingTop: 36, paddingBottom: 46 },
    // L'interlinea non sta sulla pagina: il numero di pagina la erediterebbe e la libreria la rimoltiplica a ogni foglio.
    flow: { fontSize: 10.5, lineHeight: 1.3 },
    title: { fontFamily: f.display, fontSize: p.title, lineHeight: 1.08 },
    soft: { color: c.muted },
  });
  const align = p.center ? 'center' : 'left';
  const head = (over: string): ReactNode => <>
    {logo && <Image src={logo} style={{ height: 44, maxWidth: 150, objectFit: 'contain', alignSelf: p.center ? 'center' : 'flex-start', marginBottom: 8 }} />}
    <Text style={[s.title, { color: over, textAlign: align }]}>{r.name}</Text>
    {d.tagline ? <Text style={{ color: over, textAlign: align, marginTop: 6, fontSize: 12 }}>{d.tagline}</Text> : null}
  </>;

  const Header = () => {
    const on = inkOn(c.accent), pad = { paddingHorizontal: M, paddingTop: 34, paddingBottom: 24 };
    switch (d.template) {
      case 'moderno': return <View style={{ ...pad, backgroundColor: c.accent, width: W - 90 }}>{head(on)}</View>;
      case 'pizzeria': return <View><View style={{ ...pad, backgroundColor: c.accent, alignItems: 'center' }}>{head(on)}</View><View style={{ flexDirection: 'row', height: 7 }}>{['#1B7F3B', '#FFFFFF', c.accent].map((x, i) => <View key={i} style={{ flex: 1, backgroundColor: x }} />)}</View></View>;
      case 'streetfood': return <View style={{ margin: M, marginBottom: 0, padding: 18, backgroundColor: c.accent, border: `3pt solid ${c.text}` }}>{head(on)}</View>;
      case 'pub': return <View style={{ margin: M, marginBottom: 0, padding: 5, backgroundColor: c.accent, borderRadius: 8 }}><View style={{ border: `1.5pt solid ${on}`, borderRadius: 5, padding: 16, alignItems: 'center' }}>{head(on)}</View></View>;
      case 'sushi': return <View style={{ ...pad, minHeight: 150, justifyContent: 'flex-end' }}><Svg style={{ position: 'absolute', right: M, top: 26, width: 120, height: 120 }} viewBox="0 0 120 120"><Circle cx="60" cy="60" r="60" fill={c.accent} /></Svg><View style={{ maxWidth: 340 }}>{head(c.text)}</View></View>;
      case 'caffetteria': return <View style={{ margin: M, marginBottom: 0, padding: 22, border: `1.5pt solid ${c.accent}`, borderRadius: 22, backgroundColor: opts.white ? '#FFFFFF' : d.colors.surface, alignItems: 'center' }}>{head(opts.white ? c.text : inkOn(d.colors.surface) === '#FFFFFF' ? '#FFFFFF' : c.text)}</View>;
      case 'trattoria': return <View><Svg style={{ width: W, height: 36 }} viewBox={`0 0 ${W} 36`}>{Array.from({ length: Math.ceil(W / 24) }, (_, i) => <Rect key={i} x={i * 24} y={0} width={12} height={36} fill={c.accent} opacity={.5} />)}{[0, 24].map((y) => <Rect key={y} x={0} y={y} width={W} height={12} fill={c.accent} opacity={.5} />)}</Svg><View style={{ ...pad, paddingTop: 22 }}>{head(ink)}</View></View>;
      case 'finedining': return <View style={{ ...pad, paddingTop: 56 }}>{head(c.text)}<Svg style={{ width: 120, height: 14, alignSelf: 'center', marginTop: 14 }} viewBox="0 0 120 16"><Path d="M2 8H50M70 8h48M60 2l6 6-6 6-6-6z" stroke={ink} strokeWidth={1} fill="none" /></Svg></View>;
      case 'luxury': return <View style={{ ...pad, paddingTop: 56 }}>{head(c.text)}<View style={{ height: .75, backgroundColor: ink, marginTop: 16 }} /></View>;
      default: return <View style={{ ...pad, paddingTop: 48 }}>{head(c.text)}</View>;
    }
  };

  // Due colonne: le categorie si dividono in due metà di altezza simile, senza cambiare ordine.
  const weight = (x: Snapshot['categories'][number]) => 3 + x.items.reduce((n, i) => n + 1.6 + Math.ceil(i.description.length / 42) * .9, 0);
  const total = snap.categories.reduce((n, x) => n + weight(x), 0);
  const twoCols = p.columns && total > 26 && total < 95 && snap.categories.length > 1;

  const price = (i: SnapItem) => [i.price != null ? money(i.price, r.currency, LANG_LOCALE[opts.lang]) : '', i.price_note].filter(Boolean).join(' ');
  const Dish = ({ i }: { i: SnapItem }) => {
    const x = i.i18n[opts.lang], all = i.allergens.map((a) => num.get(a)).filter(Boolean).join(',');
    const desc = tr(i, opts.lang, 'description') || x?.ingredients || i.ingredients, note = x?.note || i.note;
    const tags = i.tags.map((k) => TAGS[k]?.[opts.lang]).filter(Boolean).join(', ');
    const opt = i.options.flatMap((g) => g.choices.filter((ch) => ch.delta_cents !== 0).map((ch) => `${x?.options[ch.id] || ch.name} ${ch.delta_cents > 0 ? '+' : '-'}${money(Math.abs(ch.delta_cents), r.currency, LANG_LOCALE[opts.lang])}`)).join(', ');
    const name = <Text style={{ fontWeight: 700, fontSize: 12 }}>{tr(i, opts.lang, 'name')}{all ? <Text style={{ fontWeight: 400, fontSize: 8, color: c.muted }}> ({all})</Text> : null}</Text>;
    return (
      <View wrap={false} style={{ marginBottom: 11, alignItems: p.center && !p.dots ? 'center' : 'stretch' }}>
        {p.center && !p.dots ? name : <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}><View style={{ flexShrink: 1, flexBasis: 'auto', maxWidth: `${100 - Math.min(50, price(i).length * (twoCols ? 3 : 1.8) + 4)}%` }}>{name}</View>
          <View style={{ flexGrow: 1, minWidth: 10, marginBottom: 4, ...(p.dots && { borderBottom: `1pt dotted ${c.muted}` }) }} /><Text style={{ flexShrink: 0, textAlign: 'right', maxWidth: '50%', fontWeight: 700, fontSize: 12, color: d.template === 'luxury' || d.template === 'sushi' ? ink : c.text }}>{price(i)}</Text></View>}
        {[desc, note, tags, opt].filter(Boolean).map((z, k) => <Text key={k} style={[s.soft, { textAlign: p.center && !p.dots ? 'center' : 'left', fontSize: k ? 9 : 10.5 }]}>{z}</Text>)}
        {p.center && !p.dots && <Text style={{ marginTop: 2 }}>{price(i)}</Text>}
      </View>
    );
  };
  const Category = ({ x }: { x: Snapshot['categories'][number] }) => {
    const title = <Text style={{ fontFamily: f.display, fontSize: 21, lineHeight: 1.15, color: d.template === 'minimal' || d.template === 'luxury' ? c.text : ink, textAlign: p.center || p.rule === 'sides' ? 'center' : 'left' }}>{tr(x, opts.lang, 'name')}</Text>;
    const side = <View style={{ flexGrow: 1, height: 2, backgroundColor: ink }} />;
    const [first, ...rest] = x.items;
    return (
      <>
        {/* Il titolo non resta mai solo a fine pagina. */}
        <View wrap={false}>
          {p.rule === 'top' && <View style={{ height: 1, backgroundColor: c.text, marginBottom: 7 }} />}
          {p.rule === 'sides' ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>{side}<View style={{ maxWidth: 190 }}>{title}</View>{side}</View> : title}
          {tr(x, opts.lang, 'description') ? <Text style={[s.soft, { textAlign: p.center || p.rule === 'sides' ? 'center' : 'left', marginTop: 2 }]}>{tr(x, opts.lang, 'description')}</Text> : null}
          {p.rule === 'under' && <View style={{ height: .75, backgroundColor: line, marginTop: 6 }} />}
          <View style={{ height: 9 }} />
          {first && <Dish i={first} />}
        </View>
        {rest.map((i) => <Dish key={i.id} i={i} />)}
        <View style={{ height: 16 }} />
      </>
    );
  };

  let cut = snap.categories.length;
  if (twoCols) { let best = Infinity, acc = 0; snap.categories.forEach((x, k) => { acc += weight(x); const gap = Math.abs(acc - total / 2); if (gap < best) { best = gap; cut = k + 1; } }); }
  const col = (list: Snapshot['categories']) => list.map((x) => <Category key={x.id} x={x} />);

  return renderToBuffer(
    <Document title={`Menù ${r.name}`} author={r.name} language={opts.lang}>
      <Page size="A4" style={s.page}>
        <View style={{ ...s.flow, marginTop: -36 }}><Header /></View>
        <View style={{ ...s.flow, marginTop: 22, paddingHorizontal: p.center && !twoCols ? M + 50 : M }}>
          {twoCols ? <View style={{ flexDirection: 'row', gap: 30 }}><View style={{ width: (W - M * 2 - 30) / 2 }}>{col(snap.categories.slice(0, cut))}</View><View style={{ width: (W - M * 2 - 30) / 2 }}>{col(snap.categories.slice(cut))}</View></View> : col(snap.categories)}
          <View wrap={false} style={{ marginTop: 6, fontSize: 8.5 }}>
            <Svg style={{ height: 1, marginBottom: 6 }} viewBox="0 0 511 1" preserveAspectRatio="none"><Line x1="0" y1="0" x2="511" y2="0" stroke={c.muted} strokeWidth={1} /></Svg>
            {used.length > 0 && <Text style={s.soft}>{t.allergens}: {used.map((a) => `${num.get(a)} ${ALLERGENS[a][opts.lang]}`).join(', ')}.</Text>}
            <Text style={s.soft}>{t.allergensAsk}</Text>
          </View>
        </View>
        <View fixed style={{ position: 'absolute', left: M, right: M, bottom: 20, flexDirection: 'row', justifyContent: 'space-between', fontSize: 8.5, color: c.muted }}>
          <Text>{[r.address, r.phone].filter(Boolean).join(', ')}</Text><Text render={({ pageNumber, totalPages }) => (totalPages > 1 ? `${pageNumber} / ${totalPages}` : '')} />
        </View>
      </Page>
    </Document>);
}

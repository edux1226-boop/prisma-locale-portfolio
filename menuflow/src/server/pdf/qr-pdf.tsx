import 'server-only';
import { Document, Image, Page, Path, Rect, renderToBuffer, Svg, Text, View } from '@react-pdf/renderer';
import { qrShape, type QrStyle } from '@/lib/qr';
import { pdfFonts } from './fonts';

export type Tag = { url: string; title: string };
const SHEETS = { 2: { cols: 1, qr: 270, title: 34, text: 15 }, 6: { cols: 2, qr: 165, title: 20, text: 9.5 }, 12: { cols: 3, qr: 118, title: 14, text: 7 } } as const;
export type PerPage = keyof typeof SHEETS;

/** Fogli A4 da ritagliare: due, sei o dodici QR per pagina, con le linee di taglio. */
export async function qrPdf(venue: string, tags: Tag[], style: QrStyle, logo: Buffer | null, per: PerPage): Promise<Buffer> {
  const f = pdfFonts('albert'), c = SHEETS[per], rows = per / c.cols;
  const cell = { width: 595.28 / c.cols, height: 841 / rows };
  const pages = Array.from({ length: Math.ceil(tags.length / per) }, (_, i) => tags.slice(i * per, (i + 1) * per));
  return renderToBuffer(
    <Document title={`QR ${venue}`} author={venue}>
      {pages.map((page, k) => (
        <Page key={k} size="A4" wrap={false} style={{ flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', fontFamily: f.text }}>
          {page.map((t, n) => {
            const q = qrShape(t.url, style, style.logo && !!logo), u = c.qr / q.size;
            return (
              <View key={n} wrap={false} style={{ ...cell, border: '0.5pt dashed #B5B5B5', alignItems: 'center', justifyContent: 'center', backgroundColor: style.light, color: style.dark, padding: 8 }}>
                <Text style={{ fontWeight: 700, fontSize: c.text + 2, textAlign: 'center' }}>{venue}</Text>
                <View style={{ width: c.qr, height: c.qr }}>
                  <Svg viewBox={`0 0 ${q.size} ${q.size}`} style={{ width: c.qr, height: c.qr }}><Rect x={0} y={0} width={q.size} height={q.size} fill={style.light} /><Path d={q.dark} fill={style.dark} /></Svg>
                  {q.hole && logo && <Image src={logo} style={{ position: 'absolute', left: (q.hole.at + .6) * u, top: (q.hole.at + .6) * u, width: (q.hole.side - 1.2) * u, height: (q.hole.side - 1.2) * u, objectFit: 'contain' }} />}
                </View>
                {t.title ? <Text style={{ fontWeight: 700, fontSize: c.title, lineHeight: 1.1, textAlign: 'center' }}>{t.title}</Text> : null}
                {style.text ? <Text style={{ fontSize: c.text, marginTop: 3, textAlign: 'center' }}>{style.text}</Text> : null}
              </View>
            );
          })}
        </Page>
      ))}
    </Document>);
}

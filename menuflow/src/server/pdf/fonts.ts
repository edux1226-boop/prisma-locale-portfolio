import 'server-only';
import { Font } from '@react-pdf/renderer';
import { FONTS, type FontId } from '@/lib/design';
import { fontFile } from '../qr';

const done = new Set<string>();
/** Registra la coppia scelta e restituisce i nomi da usare negli stili. */
export function pdfFonts(id: FontId) {
  const { display: [dn, df, dw], text: [tn, tf] } = FONTS[id];
  const D = `${dn} titoli`;
  if (!done.has(id)) {
    Font.register({ family: D, src: fontFile(`${df}-${dw}`) });
    Font.register({ family: tn, fonts: [{ src: fontFile(`${tf}-400`), fontWeight: 400 }, { src: fontFile(`${tf}-700`), fontWeight: 700 }] });
    // In un menù le parole non si spezzano a fine riga.
    Font.registerHyphenationCallback((w) => [w]);
    done.add(id);
  }
  return { display: D, text: tn };
}

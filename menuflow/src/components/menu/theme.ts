import type { CSSProperties } from 'react';
import { contrast, FONTS, inkOn, type Design, type FontId } from '@/lib/design';

/** @font-face della sola coppia scelta: il telefono scarica due o tre file, non venti. */
export function fontCss(id: FontId): string {
  const f = FONTS[id];
  const face = (family: string, file: string, weight: number, italic = false) =>
    `@font-face{font-family:"${family}";src:url("/fonts/${file}.woff2") format("woff2");font-weight:${weight};font-style:${italic ? 'italic' : 'normal'};font-display:swap}`;
  const [df, dfile, dw] = f.display;
  const [tf, tfile] = f.text;
  return [face(df, `${dfile}-${dw}`, dw), face(tf, `${tfile}-400`, 400), face(tf, `${tfile}-700`, 700)].join('');
}
export const fontFiles = (id: FontId) => {
  const f = FONTS[id];
  return [`/fonts/${f.display[1]}-${f.display[2]}.woff2`, `/fonts/${f.text[1]}-400.woff2`];
};

export function themeVars(d: Design): CSSProperties {
  const f = FONTS[d.font], c = d.colors;
  return {
    '--m-bg': c.bg, '--m-surface': c.surface, '--m-text': c.text, '--m-muted': c.muted, '--m-accent': c.accent,
    '--m-on-accent': inkOn(c.accent),
    // L'accento si usa per scrivere solo dove resta leggibile sullo sfondo scelto.
    '--m-accent-ink': contrast(c.accent, c.bg) >= 4.5 ? c.accent : c.text,
    '--m-accent-ink-s': contrast(c.accent, c.surface) >= 4.5 ? c.accent : inkOn(c.surface),
    '--m-on-surface': contrast(c.text, c.surface) >= 4.5 ? c.text : inkOn(c.surface),
    '--m-display': `"${f.display[0]}", serif`, '--m-display-w': f.display[2], '--m-body': `"${f.text[0]}", system-ui, sans-serif`,
  } as CSSProperties;
}

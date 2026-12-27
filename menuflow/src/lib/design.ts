import { z } from 'zod';
import type { Kind } from './kinds';

/** Coppie di caratteri. `display` e `text` puntano ai file in public/fonts. */
export const FONTS = {
  albert: { name: 'Albert Sans', display: ['Albert Sans', 'albert-sans', 500], text: ['Albert Sans', 'albert-sans'] },
  syne: { name: 'Syne e Instrument Sans', display: ['Syne', 'syne', 700], text: ['Instrument Sans', 'instrument-sans'] },
  shrikhand: { name: 'Shrikhand e Cabin', display: ['Shrikhand', 'shrikhand', 400], text: ['Cabin', 'cabin'] },
  italiana: { name: 'Italiana ed EB Garamond', display: ['Italiana', 'italiana', 400], text: ['EB Garamond', 'eb-garamond'] },
  bungee: { name: 'Bungee e Archivo Narrow', display: ['Bungee', 'bungee', 400], text: ['Archivo Narrow', 'archivo-narrow'] },
  alfa: { name: 'Alfa Slab One e Zilla Slab', display: ['Alfa Slab One', 'alfa-slab-one', 400], text: ['Zilla Slab', 'zilla-slab'] },
  shippori: { name: 'Shippori Mincho e Zen Kaku', display: ['Shippori Mincho', 'shippori-mincho', 500], text: ['Zen Kaku Gothic New', 'zen-kaku-gothic-new'] },
  fraunces: { name: 'Fraunces e DM Sans', display: ['Fraunces', 'fraunces', 500], text: ['DM Sans', 'dm-sans'] },
  young: { name: 'Young Serif e Vollkorn', display: ['Young Serif', 'young-serif', 400], text: ['Vollkorn', 'vollkorn'] },
  bodoni: { name: 'Bodoni Moda e Jost', display: ['Bodoni Moda', 'bodoni-moda', 400], text: ['Jost', 'jost'] },
} as const satisfies Record<string, { name: string; display: readonly [string, string, number]; text: readonly [string, string] }>;
export type FontId = keyof typeof FONTS;
export const FONT_IDS = Object.keys(FONTS) as [FontId, ...FontId[]];

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Colore non valido');
export const ColorsSchema = z.object({ bg: hex, surface: hex, text: hex, muted: hex, accent: hex });
export type Colors = z.infer<typeof ColorsSchema>;

export const LAYOUTS = { list: 'Lista', cards: 'Schede con foto', grid: 'Griglia' } as const;
export const PRICES = { right: 'A destra', below: 'Sotto il piatto', inline: 'Accanto al nome' } as const;

export const TEMPLATE_IDS = ['minimal', 'moderno', 'pizzeria', 'finedining', 'streetfood', 'pub', 'sushi', 'caffetteria', 'trattoria', 'luxury'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const DesignSchema = z.object({
  template: z.enum(TEMPLATE_IDS),
  colors: ColorsSchema,
  font: z.enum(FONT_IDS),
  layout: z.enum(['list', 'cards', 'grid']),
  price: z.enum(['right', 'below', 'inline']),
  photos: z.boolean(),
  cover: z.boolean(),
  ornaments: z.boolean(),
  tagline: z.string().trim().max(120).default(''),
});
export type Design = z.infer<typeof DesignSchema>;

type Template = { name: string; blurb: string; defaults: Omit<Design, 'template' | 'tagline'> };
const t = (name: string, blurb: string, font: FontId, colors: [string, string, string, string, string],
  rest: Partial<Omit<Design, 'template' | 'tagline' | 'colors' | 'font'>> = {}): Template => ({
  name, blurb,
  defaults: {
    font, colors: { bg: colors[0], surface: colors[1], text: colors[2], muted: colors[3], accent: colors[4] },
    layout: 'list', price: 'right', photos: true, cover: true, ornaments: true, ...rest,
  },
});

export const TEMPLATES: Record<TemplateId, Template> = {
  minimal: t('Minimal elegante', 'Solo testo, aria e allineamenti precisi.', 'albert', ['#FFFFFF', '#F2F3F3', '#15181A', '#666C70', '#15181A'], { photos: false, cover: false }),
  moderno: t('Ristorante moderno', 'Foto grandi e blocchi di colore netti.', 'syne', ['#EEF0F4', '#FFFFFF', '#141A2E', '#5A6177', '#2F4BE0'], { layout: 'cards', price: 'below' }),
  pizzeria: t('Pizzeria italiana', 'Testata da cartone della pizza, rosso e verde.', 'shrikhand', ['#FFFDF8', '#FFFFFF', '#2A1512', '#7A5F59', '#C8201C']),
  finedining: t('Fine dining', 'Centrato e silenzioso, come una carta degustazione.', 'italiana', ['#F5F4F0', '#FFFFFF', '#23241F', '#6B6C63', '#5C6A4E'], { photos: false, price: 'below' }),
  streetfood: t('Street food', 'Adesivi storti, contorni spessi, colori forti.', 'bungee', ['#FFD21F', '#FFFFFF', '#111111', '#4D4A3E', '#E5247B'], { layout: 'grid', price: 'inline' }),
  pub: t('Pub e hamburgeria', 'Insegna scura e caratteri da lamiera stampata.', 'alfa', ['#1C1512', '#2A201B', '#F6E9D8', '#BBA591', '#F0A02B'], { layout: 'cards' }),
  sushi: t('Sushi e cucina asiatica', 'Colonna verticale, cerchio rosso, molto vuoto.', 'shippori', ['#FBFBF9', '#FFFFFF', '#1B1C20', '#6C6D74', '#C5282F'], { layout: 'grid', price: 'below' }),
  caffetteria: t('Bar e caffetteria', 'Etichette tonde e colori da pasticceria.', 'fraunces', ['#E9F1EC', '#FFFFFF', '#21342C', '#5C7067', '#D2557A'], { layout: 'list' }),
  trattoria: t('Trattoria tradizionale', 'Tovaglia a quadri e puntini fino al prezzo.', 'young', ['#FFFFFF', '#F6F1EC', '#33201A', '#786259', '#A3262A'], { photos: false }),
  luxury: t('Luxury restaurant', 'Nero, filetti sottili e titoli molto grandi.', 'bodoni', ['#0B0C0E', '#15171A', '#F1EDE4', '#A19C91', '#C9A45C'], { cover: true, price: 'right', photos: true }),
};

export const TEMPLATE_FOR_KIND: Record<Kind, TemplateId> = {
  ristorante: 'moderno', pizzeria: 'pizzeria', trattoria: 'trattoria', bar: 'caffetteria', pub: 'pub',
  hamburgeria: 'pub', sushi: 'sushi', streetfood: 'streetfood', finedining: 'finedining', altro: 'minimal',
};

export const designFor = (template: TemplateId, accent?: string): Design => ({
  template, tagline: '', ...TEMPLATES[template].defaults,
  colors: { ...TEMPLATES[template].defaults.colors, ...(accent ? { accent } : {}) },
});

/** Legge un design salvato completando ciò che manca con i valori del modello. */
export function readDesign(raw: unknown): Design {
  const r = (raw ?? {}) as Partial<Design>;
  const base = designFor(TEMPLATE_IDS.includes(r.template as TemplateId) ? (r.template as TemplateId) : 'minimal');
  const parsed = DesignSchema.safeParse({ ...base, ...r, colors: { ...base.colors, ...r.colors } });
  return parsed.success ? parsed.data : base;
}

// ---------------------------------------------------------------- contrasto (WCAG)
function luminance(color: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
/** Il colore di testo più leggibile sopra uno sfondo. */
export const inkOn = (bg: string) => (contrast(bg, '#FFFFFF') >= contrast(bg, '#111111') ? '#FFFFFF' : '#111111');

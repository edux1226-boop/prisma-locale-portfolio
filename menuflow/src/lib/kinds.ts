export const KINDS = {
  ristorante: 'Ristorante', pizzeria: 'Pizzeria', trattoria: 'Trattoria', bar: 'Bar e caffetteria',
  pub: 'Pub e birreria', hamburgeria: 'Hamburgeria', sushi: 'Sushi e cucina asiatica',
  streetfood: 'Street food', finedining: 'Fine dining', altro: 'Altro locale',
} as const;
export type Kind = keyof typeof KINDS;
export const KIND_KEYS = Object.keys(KINDS) as [Kind, ...Kind[]];
export const kindName = (k: string) => KINDS[k as Kind] ?? KINDS.altro;

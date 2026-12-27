import type { Lang } from './langs';

/** I 14 allergeni del Regolamento UE 1169/2011, allegato II. */
export const ALLERGENS: Record<string, Record<Lang, string>> = {
  glutine: { it: 'Glutine', en: 'Gluten', fr: 'Gluten', de: 'Gluten', es: 'Gluten', pt: 'Glúten', nl: 'Gluten' },
  crostacei: { it: 'Crostacei', en: 'Crustaceans', fr: 'Crustacés', de: 'Krebstiere', es: 'Crustáceos', pt: 'Crustáceos', nl: 'Schaaldieren' },
  uova: { it: 'Uova', en: 'Eggs', fr: 'Œufs', de: 'Eier', es: 'Huevos', pt: 'Ovos', nl: 'Eieren' },
  pesce: { it: 'Pesce', en: 'Fish', fr: 'Poisson', de: 'Fisch', es: 'Pescado', pt: 'Peixe', nl: 'Vis' },
  arachidi: { it: 'Arachidi', en: 'Peanuts', fr: 'Arachides', de: 'Erdnüsse', es: 'Cacahuetes', pt: 'Amendoins', nl: 'Pinda\'s' },
  soia: { it: 'Soia', en: 'Soy', fr: 'Soja', de: 'Soja', es: 'Soja', pt: 'Soja', nl: 'Soja' },
  latte: { it: 'Latte', en: 'Milk', fr: 'Lait', de: 'Milch', es: 'Leche', pt: 'Leite', nl: 'Melk' },
  frutta_a_guscio: { it: 'Frutta a guscio', en: 'Tree nuts', fr: 'Fruits à coque', de: 'Schalenfrüchte', es: 'Frutos de cáscara', pt: 'Frutos de casca rija', nl: 'Noten' },
  sedano: { it: 'Sedano', en: 'Celery', fr: 'Céleri', de: 'Sellerie', es: 'Apio', pt: 'Aipo', nl: 'Selderij' },
  senape: { it: 'Senape', en: 'Mustard', fr: 'Moutarde', de: 'Senf', es: 'Mostaza', pt: 'Mostarda', nl: 'Mosterd' },
  sesamo: { it: 'Sesamo', en: 'Sesame', fr: 'Sésame', de: 'Sesam', es: 'Sésamo', pt: 'Sésamo', nl: 'Sesam' },
  solfiti: { it: 'Solfiti', en: 'Sulphites', fr: 'Sulfites', de: 'Sulfite', es: 'Sulfitos', pt: 'Sulfitos', nl: 'Sulfieten' },
  lupini: { it: 'Lupini', en: 'Lupin', fr: 'Lupin', de: 'Lupinen', es: 'Altramuces', pt: 'Tremoço', nl: 'Lupine' },
  molluschi: { it: 'Molluschi', en: 'Molluscs', fr: 'Mollusques', de: 'Weichtiere', es: 'Moluscos', pt: 'Moluscos', nl: 'Weekdieren' },
};
export const ALLERGEN_KEYS = Object.keys(ALLERGENS) as [string, ...string[]];

export const TAGS: Record<string, Record<Lang, string>> = {
  vegetariano: { it: 'Vegetariano', en: 'Vegetarian', fr: 'Végétarien', de: 'Vegetarisch', es: 'Vegetariano', pt: 'Vegetariano', nl: 'Vegetarisch' },
  vegano: { it: 'Vegano', en: 'Vegan', fr: 'Végan', de: 'Vegan', es: 'Vegano', pt: 'Vegano', nl: 'Veganistisch' },
  piccante: { it: 'Piccante', en: 'Spicy', fr: 'Épicé', de: 'Scharf', es: 'Picante', pt: 'Picante', nl: 'Pittig' },
  surgelato: { it: 'Prodotto surgelato', en: 'Frozen product', fr: 'Produit surgelé', de: 'Tiefkühlprodukt', es: 'Producto congelado', pt: 'Produto congelado', nl: 'Diepvriesproduct' },
};
export const TAG_KEYS = Object.keys(TAGS) as [string, ...string[]];

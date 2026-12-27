export const LANGS = ['it', 'en', 'fr', 'de', 'es', 'pt', 'nl'] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_NAMES: Record<Lang, string> = {
  it: 'Italiano', en: 'English', fr: 'Français', de: 'Deutsch', es: 'Español', pt: 'Português', nl: 'Nederlands',
};
export const LANG_LOCALE: Record<Lang, string> = {
  it: 'it-IT', en: 'en-GB', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', pt: 'pt-PT', nl: 'nl-NL',
};
export const isLang = (v: unknown): v is Lang => LANGS.includes(v as Lang);

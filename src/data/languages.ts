export type RegionFilter =
  | 'All'
  | 'Europe'
  | 'Asia'
  | 'Middle East'
  | 'Africa'
  | 'Americas'
  | 'Oceania'
  | 'Constructed';

export interface LanguageMeta {
  region: Exclude<RegionFilter, 'All'>;
  script: string;
  pronunciation?: string;
  rtl?: boolean;
}

export interface DiscoveredEntry {
  id: number;
  lang: string;
  text: string;
  count: number;
  uv: [number, number, number, number];
}

export interface HoverMatch {
  id: number;
  lang: string;
  text: string;
  count: number;
  part: string;
  plantKind: string;
  hero: boolean;
  screenX: number;
  screenY: number;
}

export const REGIONS: RegionFilter[] = [
  'All',
  'Europe',
  'Asia',
  'Middle East',
  'Africa',
  'Americas',
  'Oceania',
];

export const PLANT_LABELS: Record<string, string> = {
  rose: 'Rose',
  lily: 'Lily',
  tulip: 'Tulip',
  foliage: 'Foliage',
};

export const LANGUAGE_META: Record<string, LanguageMeta> = {
  English: {region: 'Europe', script: 'Latin'},
  Hindi: {region: 'Asia', script: 'Devanagari', pronunciation: 'Main tumse pyaar karta hoon'},
  Bengali: {region: 'Asia', script: 'Bengali', pronunciation: 'Ami tomake bhalobashi'},
  French: {region: 'Europe', script: 'Latin'},
  Spanish: {region: 'Europe', script: 'Latin'},
  Portuguese: {region: 'Europe', script: 'Latin'},
  Italian: {region: 'Europe', script: 'Latin'},
  German: {region: 'Europe', script: 'Latin'},
  Japanese: {region: 'Asia', script: 'Kanji & Hiragana', pronunciation: 'Aishiteru'},
  Korean: {region: 'Asia', script: 'Hangul', pronunciation: 'Saranghae'},
  'Chinese (Simplified)': {region: 'Asia', script: 'Hanzi', pronunciation: 'Wǒ ài nǐ'},
  Arabic: {region: 'Middle East', script: 'Arabic', pronunciation: 'Uhibbuk', rtl: true},
  Russian: {region: 'Europe', script: 'Cyrillic', pronunciation: 'Ya lyublyu tebya'},
  Turkish: {region: 'Middle East', script: 'Latin'},
  Thai: {region: 'Asia', script: 'Thai', pronunciation: 'Chan rak khun'},
  Greek: {region: 'Europe', script: 'Greek', pronunciation: 'S’agapó'},
  Dutch: {region: 'Europe', script: 'Latin'},
  Indonesian: {region: 'Asia', script: 'Latin'},
  'Chinese (Traditional)': {region: 'Asia', script: 'Hanzi', pronunciation: 'Wǒ ài nǐ'},
  Marathi: {region: 'Asia', script: 'Devanagari', pronunciation: 'Mi tujhyavar prem karto'},
  Nepali: {region: 'Asia', script: 'Devanagari', pronunciation: 'Ma timilai maya garchu'},
  Tamil: {region: 'Asia', script: 'Tamil', pronunciation: 'Naan unnai kadhalikkiren'},
  Telugu: {region: 'Asia', script: 'Telugu', pronunciation: 'Nenu ninnu premistunnanu'},
  Gujarati: {region: 'Asia', script: 'Gujarati', pronunciation: 'Hun tane prem karun chhun'},
  Kannada: {region: 'Asia', script: 'Kannada', pronunciation: 'Naanu ninnannu preetisuttene'},
  Malayalam: {region: 'Asia', script: 'Malayalam', pronunciation: 'Njaan ninne snehikkunnu'},
  Punjabi: {region: 'Asia', script: 'Gurmukhi', pronunciation: 'Main tainu pyaar karda haan'},
  Odia: {region: 'Asia', script: 'Odia', pronunciation: 'Mu tumaku bhala pae'},
  Urdu: {region: 'Asia', script: 'Nastaliq', pronunciation: 'Main tum se mohabbat karta hoon', rtl: true},
  Persian: {region: 'Middle East', script: 'Persian', pronunciation: 'Doosetat daram', rtl: true},
  Hebrew: {region: 'Middle East', script: 'Hebrew', pronunciation: 'Ani ohev otakh', rtl: true},
  Sinhala: {region: 'Asia', script: 'Sinhala', pronunciation: 'Mama oyata adarei'},
  Khmer: {region: 'Asia', script: 'Khmer', pronunciation: 'Khnhom sralanh anak'},
  Armenian: {region: 'Middle East', script: 'Armenian', pronunciation: 'Yes kez sirum em'},
  Georgian: {region: 'Europe', script: 'Georgian', pronunciation: 'Miq’varkhar'},
  Amharic: {region: 'Africa', script: 'Ge’ez', pronunciation: 'Ewedihalehu'},
  Ukrainian: {region: 'Europe', script: 'Cyrillic', pronunciation: 'Ya tebe kokhayu'},
  Kazakh: {region: 'Asia', script: 'Cyrillic', pronunciation: 'Men seni süyemin'},
  Mongolian: {region: 'Asia', script: 'Cyrillic', pronunciation: 'Bi chamd khairtai'},
  Vietnamese: {region: 'Asia', script: 'Latin'},
  Filipino: {region: 'Asia', script: 'Latin'},
  Malay: {region: 'Asia', script: 'Latin'},
  Swahili: {region: 'Africa', script: 'Latin'},
  Zulu: {region: 'Africa', script: 'Latin'},
  Polish: {region: 'Europe', script: 'Latin'},
  Czech: {region: 'Europe', script: 'Latin'},
  Hungarian: {region: 'Europe', script: 'Latin'},
  Romanian: {region: 'Europe', script: 'Latin'},
  Swedish: {region: 'Europe', script: 'Latin'},
  Norwegian: {region: 'Europe', script: 'Latin'},
  Danish: {region: 'Europe', script: 'Latin'},
  Finnish: {region: 'Europe', script: 'Latin'},
  Icelandic: {region: 'Europe', script: 'Latin'},
  Irish: {region: 'Europe', script: 'Latin'},
  Welsh: {region: 'Europe', script: 'Latin'},
  Catalan: {region: 'Europe', script: 'Latin'},
  Hawaiian: {region: 'Oceania', script: 'Latin'},
  'Māori': {region: 'Oceania', script: 'Latin'},
  Esperanto: {region: 'Constructed', script: 'Latin'},
  Sanskrit: {region: 'Asia', script: 'Devanagari', pronunciation: 'Aham tvayi snihyami'},
  Assamese: {region: 'Asia', script: 'Bengali-Assamese', pronunciation: 'Moi tomak bhal paon'},
  'Korean (formal)': {region: 'Asia', script: 'Hangul', pronunciation: 'Saranghamnida'},
  Lao: {region: 'Asia', script: 'Lao', pronunciation: 'Khoy hak chao'},
  Burmese: {region: 'Asia', script: 'Myanmar', pronunciation: 'Chit te'},
  Pashto: {region: 'Asia', script: 'Arabic', pronunciation: 'Za ta sara meena laram', rtl: true},
  Yiddish: {region: 'Europe', script: 'Hebrew', pronunciation: 'Ikh hob dikh lib', rtl: true},
  Afrikaans: {region: 'Africa', script: 'Latin'},
  Albanian: {region: 'Europe', script: 'Latin'},
  Basque: {region: 'Europe', script: 'Latin'},
  Belarusian: {region: 'Europe', script: 'Cyrillic', pronunciation: 'Ya tsyabe kakhayu'},
  Bulgarian: {region: 'Europe', script: 'Cyrillic', pronunciation: 'Obicham te'},
  Croatian: {region: 'Europe', script: 'Latin'},
  Serbian: {region: 'Europe', script: 'Cyrillic', pronunciation: 'Volim te'},
  Macedonian: {region: 'Europe', script: 'Cyrillic', pronunciation: 'Te sakam'},
  Slovak: {region: 'Europe', script: 'Latin'},
  Slovenian: {region: 'Europe', script: 'Latin'},
  Estonian: {region: 'Europe', script: 'Latin'},
  Latvian: {region: 'Europe', script: 'Latin'},
  Lithuanian: {region: 'Europe', script: 'Latin'},
  Galician: {region: 'Europe', script: 'Latin'},
  Luxembourgish: {region: 'Europe', script: 'Latin'},
  Maltese: {region: 'Europe', script: 'Latin'},
  'Scottish Gaelic': {region: 'Europe', script: 'Latin'},
  Faroese: {region: 'Europe', script: 'Latin'},
  Breton: {region: 'Europe', script: 'Latin'},
  Occitan: {region: 'Europe', script: 'Latin'},
  Corsican: {region: 'Europe', script: 'Latin'},
  'West Frisian': {region: 'Europe', script: 'Latin'},
  Yoruba: {region: 'Africa', script: 'Latin'},
  Igbo: {region: 'Africa', script: 'Latin'},
  Hausa: {region: 'Africa', script: 'Latin'},
  Somali: {region: 'Africa', script: 'Latin'},
  Xhosa: {region: 'Africa', script: 'Latin'},
  Malagasy: {region: 'Africa', script: 'Latin'},
  Kinyarwanda: {region: 'Africa', script: 'Latin'},
  Tswana: {region: 'Africa', script: 'Latin'},
  Shona: {region: 'Africa', script: 'Latin'},
  Chichewa: {region: 'Africa', script: 'Latin'},
  Lingala: {region: 'Africa', script: 'Latin'},
  Wolof: {region: 'Africa', script: 'Latin'},
  Oromo: {region: 'Africa', script: 'Latin'},
  Azerbaijani: {region: 'Middle East', script: 'Latin'},
  Uzbek: {region: 'Asia', script: 'Latin'},
  Turkmen: {region: 'Asia', script: 'Latin'},
  Kyrgyz: {region: 'Asia', script: 'Cyrillic', pronunciation: 'Men seni süyöm'},
  Tatar: {region: 'Europe', script: 'Cyrillic', pronunciation: 'Min sine yaratam'},
  Tajik: {region: 'Asia', script: 'Cyrillic', pronunciation: 'Man turo dust medoram'},
  'Kurdish (Kurmanji)': {region: 'Middle East', script: 'Latin'},
  Javanese: {region: 'Asia', script: 'Latin'},
  Sundanese: {region: 'Asia', script: 'Latin'},
  Cebuano: {region: 'Asia', script: 'Latin'},
  Samoan: {region: 'Oceania', script: 'Latin'},
  Tongan: {region: 'Oceania', script: 'Latin'},
  Fijian: {region: 'Oceania', script: 'Latin'},
  'Haitian Creole': {region: 'Americas', script: 'Latin'},
  Quechua: {region: 'Americas', script: 'Latin'},
  Guarani: {region: 'Americas', script: 'Latin'},
};

export function getLanguageMeta(lang: string): LanguageMeta {
  return LANGUAGE_META[lang] ?? {region: 'Europe', script: 'Latin'};
}

export function formatPlantPart(plantKind: string, part: string, hero: boolean): string {
  const flower = hero ? 'Hero Rose' : PLANT_LABELS[plantKind] ?? 'Bloom';
  if (plantKind === 'foliage') return `Foliage · ${part}`;
  return `${flower} · ${part}`;
}

/**
 * Names and words the Khmer lessons keep in Latin letters, as they are said
 * in Khmer: the Khmer recording voice reads Khmer letters only
 * (./normalise.ts, docs/notes/recorded-audio.md, "Khmer"). The screen always
 * keeps the Latin spelling. Longer names come first, because each is replaced
 * wherever it is found. The recorder stops at a Latin letter that is left, so
 * a new name in a lesson must be added here.
 */
const NAMES: Readonly<Record<string, string>> = {
  'Johannes Gutenberg': 'យ៉ូហាន ហ្គូតិនបឺក',
  Hammurabi: 'ហាំមូរ៉ាប៊ី',
  Gutenberg: 'ហ្គូតិនបឺក',
  'Bi Sheng': 'ប៊ី សឹង',
  'East Homes': 'អ៊ីសហូម',
  'Harapan Valley': 'ហារ៉ាប៉ាន់វ៉ាលី',
  'Tallgrass Valley': 'ថលហ្គ្រាសវ៉ាលី',
  'Sunrise School': 'សាន់រ៉ាយស្គូល',
  'Mina L.': 'មីណា អិល',
  "Tassili n'Ajjer": 'តាស៊ីលី ណាចឺ',
  Riverstone: 'រីវើស្តូន',
  Riverlands: 'រីវើឡែន',
  Coastport: 'ខូសផត',
  Brookside: 'ប្រ៊ុកសាយ',
  Lakeside: 'ឡេកសាយ',
  Hillside: 'ហ៊ីលសាយ',
  Bayview: 'បេវីយូ',
  Banwa: 'បានវ៉ា',
  Blombos: 'ប្លុំបូស',
  Timbuktu: 'ទីមប៊ុកទូ',
  Ubuntu: 'អ៊ូប៊ុនទូ',
  Nowruz: 'ណូរូស',
  kimjang: 'គីមចាង',
  lakalaka: 'ឡាកាឡាកា',
  couscous: 'គូសគូស',
  coffee: 'ខហ្វី',
  kahveh: 'កាវេ',
  qahwah: 'កាវ៉ា',
  caffè: 'កាហ្វេ',
  kente: 'កេនតេ',
  Amara: 'អាម៉ារ៉ា',
  Nadia: 'ណាឌីយ៉ា',
  Ana: 'អាណា',
  Hana: 'ហាណា',
  Kofi: 'កូហ្វី',
  Leo: 'លីអូ',
  Mei: 'មី',
  Mina: 'មីណា',
  Noor: 'នួរ',
  Ravi: 'រ៉ាវី',
  Sami: 'សាមី',
  Sara: 'សារ៉ា',
  ML: 'អិមអិល',
  A: 'អេ',
  B: 'ប៊ី',
  C: 'ស៊ី',
  D: 'ឌី',
  E: 'អ៊ី',
  F: 'អេហ្វ',
};

/** Longest first, each matched as a whole word. */
export const KHMER_NAMES: ReadonlyArray<readonly [RegExp, string]> = Object.entries(NAMES)
  .sort(([a], [b]) => b.length - a.length)
  .map(([name, said]) => [new RegExp(`(?<![A-Za-zÀ-ÿ])${name.replace(/\./g, '\\.')}(?![A-Za-zÀ-ÿ])`, 'g'), said] as const);

/**
 * How the recording voices say East Asian History's Chinese, Korean and Japanese
 * names (docs/notes/recorded-audio.md, "East Asian History"). Each name has:
 *
 * - `en`: its sounds for Kokoro, in the letters its phonemiser uses (misaki,
 *   American English: A as in "say", I "sky", O "go", W "how", Y "boy"). They go to
 *   the voice as `[name](/sounds/)`, which the phonemiser reads as given. Left out
 *   where Kokoro already says the name well.
 * - `ms`: the same name spelled as Indonesian and Malay read letters aloud (c as in
 *   "chin"), for the MMS voices, which otherwise say "Qing" as "King". Left out where
 *   the usual spelling already reads well.
 *
 * The screen always keeps the lesson's own spelling. Used for this course only, so no
 * other course's recording changes. The Vietnamese and Thai lessons already write most
 * names in their own letters.
 */
interface Said {
  en?: string;
  ms?: string;
}

const NAMES: Readonly<Record<string, Said>> = {
  // China: dynasties, states and people
  Qin: { ms: 'Cin' },
  Qing: { ms: 'Cing' },
  Qi: { ms: 'Ci' },
  Zhou: { ms: 'Jo' },
  Zhao: { en: 'ʤˈW', ms: 'Jao' },
  Xiongnu: { en: 'ʃjˈʊŋnˌu', ms: 'Syungnu' },
  Yuezhi: { en: 'jwˌɛʤˈɜɹ', ms: 'Yue-je' },
  Dzungar: { en: 'zˈʊŋɡɑɹ', ms: 'Zunggar' },
  Dzungars: { en: 'zˈʊŋɡɑɹz' },
  Shang: { en: 'ʃˈɑŋ', ms: 'Syang' },
  Tang: { en: 'tˈɑŋ' },
  Shu: { ms: 'Syu' },
  Sui: { en: 'swˈA', ms: 'Suei' },
  Liao: { en: 'ljˈW' },
  Yuan: { en: 'juˈɑn' },
  Yan: { en: 'jˈɛn', ms: 'Yen' },
  Jurchen: { ms: 'Jurcen' },
  'Fu Hao': { en: 'fˌu hˈW' },
  'Shi Huang': { en: 'ʃˌɜɹ hwˈɑŋ', ms: 'Se Huang' },
  'Zhang Qian': { en: 'ʤˌɑŋ ʧjˈɛn', ms: 'Jang Cien' },
  'Liu Bang': { en: 'ljˌu bˈɑŋ' },
  'Liu Bei': { en: 'ljˌu bˈA' },
  'Sun Quan': { en: 'sˌun ʧwˈɑn', ms: 'Sun Cuen' },
  'Cao Cao': { en: 'tsˌW tsˈW', ms: 'Tsao Tsao' },
  'An Lushan': { en: 'ˌɑn lˌuʃˈɑn', ms: 'An Lusyan' },
  Lushan: { en: 'lˌuʃˈɑn', ms: 'Lusyan' },
  'Xu Jing': { en: 'ʃˌu ʤˈɪŋ', ms: 'Syu Jing' },
  'Zhu Xianmin': { en: 'ʤˌu ʃjˌɛnmˈɪn', ms: 'Ju Syenmin' },
  'Zhu Yuanzhang': { en: 'ʤˌu juˌɑnʤˈɑŋ', ms: 'Ju Yuenjang' },
  Zhu: { en: 'ʤˈu', ms: 'Ju' },
  Hongwu: { en: 'hˌʊŋwˈu' },
  'Zhu Di': { en: 'ʤˌu dˈi', ms: 'Ju Di' },
  Yongle: { en: 'jˌʊŋlˈʌ' },
  'Zheng He': { en: 'ʤˌʌŋ hˈʌ', ms: 'Jeng He' },
  'Zheng Chenggong': { en: 'ʤˌʌŋ ʧˌʌŋɡˈʊŋ', ms: 'Jeng Cengkung' },
  Zheng: { en: 'ʤˈʌŋ', ms: 'Jeng' },
  Koxinga: { en: 'kˌɑkʃˈɪŋɡə', ms: 'Koksingga' },
  Kangxi: { en: 'kˌɑŋʃˈi', ms: 'Kangsyi' },
  Qianlong: { en: 'ʧjˌɛnlˈʊŋ', ms: 'Cienlung' },
  'Lin Zexu': { en: 'lˌɪn zˌʌʃˈu', ms: 'Lin Zesyu' },
  'Hong Xiuquan': { en: 'hˌʊŋ ʃjˌOʧwˈɑn', ms: 'Hung Syiucuen' },
  'Zeng Guofan': { en: 'zˌʌŋ ɡwˌɔfˈɑn', ms: 'Zeng Kuofan' },
  Zeng: { en: 'zˈʌŋ' },
  Guangxu: { en: 'ɡwˌɑŋʃˈu', ms: 'Kuangsyu' },
  'Yat-sen': { en: 'jˌɑtsˈɛn' },
  'Yuan Shikai': { en: 'juˌɑn ʃˌɜɹkˈI', ms: 'Yuen Sekai' },
  Puyi: { en: 'pˌujˈi' },
  'Chiang Kai-shek': { en: 'ʧˌæŋ kˌIʃˈɛk', ms: 'Ciang Kai-syek' },
  Chiang: { en: 'ʧˈæŋ', ms: 'Ciang' },
  'Mao Zedong': { en: 'mˌW zˌʌdˈʊŋ', ms: 'Mao Zetung' },
  'He Huangyou': { en: 'hˌʌ hwˌɑŋjˈO' },
  'Deng Xiaoping': { en: 'dˌʌŋ ʃjˌWpˈɪŋ', ms: 'Teng Syaoping' },
  'Lee Teng-hui': { en: 'lˌi tˌʌŋhwˈA' },
  'Chen Shui-bian': { en: 'ʧˌʌn ʃwˌAbjˈɛn', ms: 'Cen Syuei-pien' },
  // China, Hong Kong, Macao and Taiwan: places
  'Xi’an': { en: 'ʃˌiˈɑn', ms: 'Syi-an' },
  'Chang’an': { en: 'ʧˌɑŋˈɑn', ms: 'Cang-an' },
  Anyang: { en: 'ˌɑnjˈɑŋ' },
  Luoyang: { en: 'lwˌɔjˈɑŋ' },
  Xiamen: { en: 'ʃjˌɑmˈʌn', ms: 'Syiamen' },
  Shanghai: { ms: 'Syanghai' },
  Shandong: { en: 'ʃˌɑndˈʊŋ', ms: 'Syantung' },
  Shenyang: { en: 'ʃˌʌnjˈɑŋ', ms: 'Syenyang' },
  Shenzhen: { en: 'ʃˌʌnʤˈʌn', ms: 'Syenjen' },
  Shekou: { en: 'ʃˌʌkˈO', ms: 'Syekou' },
  Qingdao: { en: 'ʧˌɪŋdˈW', ms: 'Cingtao' },
  Qingming: { en: 'ʧˌɪŋmˈɪŋ', ms: 'Cingming' },
  Quanzhou: { en: 'ʧwˌɑnʤˈO', ms: 'Cuenjo' },
  Hangzhou: { en: 'hˌɑŋʤˈO', ms: 'Hangjo' },
  Guangzhou: { ms: 'Kuangjo' },
  Fuzhou: { ms: 'Fujo' },
  Longquan: { en: 'lˌʊŋʧwˈɑn', ms: 'Lungcuen' },
  Dalian: { en: 'dˌɑljˈɛn' },
  Liaodong: { en: 'ljˌWdˈʊŋ' },
  Changchun: { ms: 'Cangcun' },
  Changsha: { en: 'ʧˌɑŋʃˈɑ', ms: 'Cangsya' },
  Chongqing: { ms: 'Cungcing' },
  Wuchang: { en: 'wˌuʧˈɑŋ', ms: 'Wucang' },
  Dadu: { en: 'dˌɑdˈu' },
  Tianjin: { ms: 'Tienjin' },
  Tsinghua: { en: 'ʧˌɪŋhwˈɑ', ms: 'Cinghua' },
  Nankai: { en: 'nˌɑnkˈI' },
  Kaohsiung: { en: 'kˌWʃˈʊŋ', ms: 'Kaosyung' },
  Taiping: { en: 'tˌIpˈɪŋ' },
  Yangtze: { en: 'jˈæŋksi', ms: 'Yangce' },
  Hanyang: { en: 'hˌɑnjˈɑŋ' },
  Ferghana: { en: 'fɜɹɡˈɑnə', ms: 'Fergana' },
  // Korea
  Gojoseon: { en: 'ɡˌOʤˈOsʌn', ms: 'Kojoson' },
  Goguryeo: { en: 'ɡˌOɡˈuɹjʌ', ms: 'Koguryo' },
  Baekje: { en: 'bˈækʤA', ms: 'Pekje' },
  Silla: { en: 'ʃˈɪlə', ms: 'Syilla' },
  Gaya: { en: 'ɡˈɑjə' },
  Buyeo: { en: 'bˈujʌ', ms: 'Buyo' },
  Balhae: { en: 'bˈɑlhA', ms: 'Palhe' },
  Goryeo: { en: 'ɡˈOɹjʌ', ms: 'Koryo' },
  Joseon: { en: 'ʤˈOsʌn', ms: 'Joson' },
  'Wang Geon': { en: 'wˌɑŋ ɡˈʌn', ms: 'Wang Kon' },
  Gaegyeong: { en: 'ɡˈAɡjʌŋ', ms: 'Kegyong' },
  Kaesong: { en: 'kˈAsˌʌŋ', ms: 'Kesong' },
  Gyeongju: { en: 'ɡjˈʌŋʤu', ms: 'Gyongju' },
  Gwangju: { en: 'ɡwˈɑŋʤu' },
  Gangjin: { en: 'ɡˈɑŋʤɪn' },
  Ganghwa: { en: 'ɡˈɑŋhwɑ' },
  Hangul: { en: 'hˈɑŋɡˌul', ms: 'Hanggul' },
  Hyecho: { en: 'hjˈAʧO', ms: 'Hyeco' },
  'Yi Seong-gye': { en: 'jˌi sˈʌŋɡˌA', ms: 'Yi Songgye' },
  'Yi Sun-sin': { en: 'jˌi sˌunsˈɪn', ms: 'Yi Sunsin' },
  Sejong: { en: 'sˈAʤˌɔŋ' },
  Gojong: { en: 'ɡˈOʤˌɔŋ', ms: 'Kojong' },
  'Kim Hong-do': { en: 'kˌɪm hˈɔŋdˌO' },
  'Kim Dae-jung': { en: 'kˌɪm dˌAʤˈʊŋ', ms: 'Kim Dejung' },
  Donghak: { en: 'dˈɔŋhˌɑk' },
  Panmunjom: { en: 'pˌɑnmˌunʤˈʌm' },
  Sinan: { en: 'ʃˈinˌɑn', ms: 'Syinan' },
  Seoul: { ms: 'Soul' },
  // Japan and Ryukyu
  Jōmon: { en: 'ʤˈOmˌɑn' },
  Yayoi: { en: 'jˈɑjˌY' },
  Asuka: { en: 'ˈɑskə' },
  Heian: { en: 'hˈAˌɑn' },
  'Heian-kyō': { en: 'hˌAˌɑn kjˈO', ms: 'Heian-kio' },
  'Heijō-kyō': { en: 'hˌAʤO kjˈO', ms: 'Heijo-kio' },
  Ashikaga: { en: 'ˌɑʃikˈɑɡə', ms: 'Asyikaga' },
  Kamakura: { en: 'kˌɑməkˈʊɹə' },
  Taira: { en: 'tˈIɹə' },
  Genpei: { en: 'ɡˈɛnpA' },
  Genji: { en: 'ɡˈɛnʤi' },
  Ōnin: { en: 'ˈOnɪn' },
  Azuchi: { en: 'ˈɑzuʧi', ms: 'Azuci' },
  'Murasaki Shikibu': { en: 'mˌʊɹəsˈɑki ʃˈikibu', ms: 'Murasaki Syikibu' },
  Murasaki: { en: 'mˌʊɹəsˈɑki' },
  'Takezaki Suenaga': { en: 'tˌɑkAzˈɑki sˌuənˈɑɡə' },
  Suenaga: { en: 'sˌuənˈɑɡə' },
  Nobunaga: { en: 'nˌObunˈɑɡə' },
  Hideyoshi: { en: 'hˌidAjˈOʃi', ms: 'Hideyosyi' },
  Toyotomi: { en: 'tˌOjOtˈOmi' },
  Ieyasu: { en: 'ˌiAjˈɑsu' },
  Yoritomo: { en: 'jˌOɹitˈOmO' },
  Sekigahara: { en: 'sˌɛkiɡəhˈɑɹə' },
  Matsumae: { en: 'mˌɑtsumˈɑA' },
  Satsuma: { en: 'sˈɑtsumə' },
  Shimonoseki: { en: 'ʃˌimOnOsˈɛki', ms: 'Syimonoseki' },
  Shimoda: { en: 'ʃimˈOdə', ms: 'Syimoda' },
  Hiroshima: { ms: 'Hirosyima' },
  Uraga: { en: 'uɹˈɑɡə' },
  Tomioka: { en: 'tˌOmiˈOkə' },
  Tokaido: { en: 'tOkˈIdO' },
  Hokkaido: { en: 'hOkˈIdO' },
  Hirohito: { en: 'hˌɪɹOhˈitO' },
  Shinkansen: { en: 'ʃˈɪnkɑnsˌɛn', ms: 'Syinkansen' },
  Tōfukuji: { en: 'tOfˈukuʤi' },
  Hakata: { en: 'hˈɑkətə' },
  Hizen: { en: 'hˈizɛn' },
  Kyushu: { en: 'kjˈuʃu', ms: 'Kyusyu' },
  Kyoto: { en: 'kjˈOtO' },
  Kwantung: { en: 'ɡwˌɑndˈʊŋ' },
  Tsushima: { en: 'tsuʃˈimə', ms: 'Tsusyima' },
  Kublai: { en: 'kˈublI' },
};

const PATTERN = new RegExp(
  `(?<![\\p{L}\\p{M}])(?:${Object.keys(NAMES)
    .sort((a, b) => b.length - a.length)
    .join('|')})(?![\\p{L}\\p{M}])`,
  'gu',
);

/** English for Kokoro (after ./normalise.ts, whose tidying would undo the sounds). */
export function sayNamesInEnglish(text: string): string {
  return text.replace(PATTERN, (name) => {
    const sounds = NAMES[name]?.en;
    return sounds ? `[${name}](/${sounds}/)` : name;
  });
}

/** Indonesian and Malay for the MMS voices (before ./normalise.ts, which turns q into k). */
export function sayNamesInMalay(text: string): string {
  return text.replace(PATTERN, (name) => NAMES[name]?.ms ?? name);
}

/**
 * Khmer dates and lists for browsers without Khmer in their Intl data.
 * Chrome and Edge have none (`Intl.DateTimeFormat.supportedLocalesOf('km')`
 * is empty there), and would write them in the browser's own language.
 * The words are CLDR's, so a browser that has Khmer writes the same.
 */
const MONTHS = 'មករា កុម្ភៈ មីនា មេសា ឧសភា មិថុនា កក្កដា សីហា កញ្ញា តុលា វិច្ឆិកា ធ្នូ'.split(' ');

/** True when this browser can't write `lang` itself and this file can. */
export const needsKhmerFormats = (lang: string): boolean => lang === 'km' && !Intl.DateTimeFormat.supportedLocalesOf('km').length;

/** "11 វិច្ឆិកា 2026": the British order (day, month, year), with the month's Khmer name. */
export function khmerDate(date: Date, options?: Intl.DateTimeFormatOptions): string {
  const month = Number(new Intl.DateTimeFormat('en-GB', { month: 'numeric', timeZone: options?.timeZone }).format(date));
  return new Intl.DateTimeFormat('en-GB', options)
    .formatToParts(date)
    .map((part) => (part.type === 'month' && /\D/.test(part.value) ? MONTHS[month - 1] : part.value))
    .join('');
}

/** "ក, ខ និង គ". */
export function khmerList(items: readonly string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} និង ${items[items.length - 1]}`;
}

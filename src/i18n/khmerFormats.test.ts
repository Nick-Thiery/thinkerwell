import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDateIn, formatListIn, formatNumberIn } from './core';
import { khmerDate, khmerList, needsKhmerFormats } from './khmerFormats';

const DAY = new Date(Date.UTC(2026, 10, 1, 12));
const OPTIONS: Intl.DateTimeFormatOptions[] = [
  { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' },
  { day: 'numeric', month: 'short', timeZone: 'UTC' },
  { month: 'long', year: 'numeric', timeZone: 'UTC' },
];

/** CLDR puts a zero-width space after និង where this file puts a space. */
const plain = (text: string) => text.replace(/[\s\u200b]+/g, '');

afterEach(() => vi.restoreAllMocks());

describe('Khmer dates and lists without the browser’s help', () => {
  it('writes them as a browser with Khmer does (Node has it)', () => {
    for (const options of OPTIONS) expect(khmerDate(DAY, options)).toBe(new Intl.DateTimeFormat('km', options).format(DAY));
    for (const list of [['ក'], ['ក', 'ខ'], ['ក', 'ខ', 'គ']]) expect(plain(khmerList(list))).toBe(plain(new Intl.ListFormat('km').format(list)));
  });

  it('takes the month in the time zone asked for', () => {
    const lateOnTheLastDay = new Date('2026-10-31T23:30:00Z');
    expect(khmerDate(lateOnTheLastDay, { month: 'long', timeZone: 'Asia/Phnom_Penh' })).toBe('វិច្ឆិកា');
  });

  it('is used only for Khmer, and only where the browser has none', () => {
    expect(needsKhmerFormats('km')).toBe(false);
    vi.spyOn(Intl.DateTimeFormat, 'supportedLocalesOf').mockReturnValue([]);
    expect(needsKhmerFormats('km')).toBe(true);
    expect(needsKhmerFormats('th')).toBe(false);
    expect(formatDateIn('km', DAY, OPTIONS[0])).toBe('1 វិច្ឆិកា 2026');
    expect(formatListIn('km', ['ក', 'ខ'])).toBe('ក និង ខ');
    expect(formatNumberIn('km', 1234.5)).toBe('1,234.5');
  });
});

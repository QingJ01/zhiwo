export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

/** A calendar day in the person's time zone, independent of the process that handles the turn. */
export function calendarDay(at: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', calendar: 'iso8601', numberingSystem: 'latn',
  }).formatToParts(at);
  const { year, month, day } = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${year}-${month}-${day}`;
}

const dayWords = [
  { pattern: /^(?:前天晚上|前晚|前夜)/u, offset: -2, evening: true },
  { pattern: /^(?:前天|前日|the day before yesterday\b)/iu, offset: -2, evening: false },
  { pattern: /^(?:昨天晚上|昨日晚上|昨晚|昨夜|last night\b|yesterday evening\b)/iu, offset: -1, evening: true },
  { pattern: /^(?:昨天|昨日|yesterday\b)/iu, offset: -1, evening: false },
  { pattern: /^(?:今天晚上|今晚|今夜|tonight\b|this evening\b)/iu, offset: 0, evening: true },
  { pattern: /^(?:今天|今日|today\b)/iu, offset: 0, evening: false },
];

/** Only an explicit leading day expression is recognized. The caller decides whether more text is allowed. */
export function relativeDay(text: string, at: Date, timeZone: string) {
  const value = text.trim();
  for (const { pattern, offset, evening } of dayWords) {
    const match = pattern.exec(value);
    if (!match) continue;
    // Shift the civil date, not the original instant. Local days can be 23 or 25 hours.
    const day = new Date(calendarDay(at, timeZone) + 'T00:00:00Z');
    day.setUTCDate(day.getUTCDate() + offset);
    return { date: day.toISOString().slice(0, 10), evening, remainder: value.slice(match[0].length).trim() };
  }
  return undefined;
}

import { describe, expect, it } from 'vitest';
import { calendarDay, relativeDay } from './calendar.js';

describe('local calendar boundaries', () => {
  it.each([
    ['Asia/Taipei', '2026-11-29T15:59:59.999Z', '2026-11-29', '2026-11-28'],
    ['Asia/Taipei', '2026-11-29T16:00:00.000Z', '2026-11-30', '2026-11-29'],
    ['Asia/Taipei', '2026-11-29T16:04:00Z', '2026-11-30', '2026-11-29'],
    ['America/Los_Angeles', '2026-11-29T16:04:00Z', '2026-11-29', '2026-11-28'],
    ['Asia/Kathmandu', '2026-11-29T18:16:00Z', '2026-11-30', '2026-11-29'],
    ['Asia/Taipei', '2026-12-31T16:05:00Z', '2027-01-01', '2026-12-31'],
    ['Asia/Taipei', '2024-02-29T16:05:00Z', '2024-03-01', '2024-02-29'],
    ['America/New_York', '2026-03-09T04:30:00Z', '2026-03-09', '2026-03-08'],
    ['America/New_York', '2026-11-02T04:30:00Z', '2026-11-01', '2026-10-31'],
    ['America/New_York', '2026-11-01T05:30:00Z', '2026-11-01', '2026-10-31'],
    ['America/New_York', '2026-11-01T06:30:00Z', '2026-11-01', '2026-10-31'],
    ['Pacific/Kiritimati', '2026-12-31T10:01:00Z', '2027-01-01', '2026-12-31'],
    ['Pacific/Pago_Pago', '2026-12-31T10:01:00Z', '2026-12-30', '2026-12-29'],
  ])('%s at %s has local day %s and last night %s', (zone, instant, today, lastNight) => {
    const at = new Date(instant);
    expect(calendarDay(at, zone)).toBe(today);
    expect(relativeDay('昨晚', at, zone)).toEqual({ date: lastNight, evening: true, remainder: '' });
  });

  it('keeps a day-only query distinct from a phrase about a date', () => {
    const at = new Date('2026-11-29T16:04:00Z');
    expect(relativeDay('前天晚上', at, 'Asia/Taipei')).toEqual({ date: '2026-11-28', evening: true, remainder: '' });
    expect(relativeDay('yesterday evening', at, 'Asia/Taipei')).toEqual({ date: '2026-11-29', evening: true, remainder: '' });
    expect(relativeDay('昨天的安排', at, 'Asia/Taipei')?.remainder).toBe('的安排');
    expect(relativeDay('yesterdays', at, 'Asia/Taipei')).toBeUndefined();
  });
});

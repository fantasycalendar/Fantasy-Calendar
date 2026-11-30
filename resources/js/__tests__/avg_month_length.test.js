import { describe, it, expect } from 'vitest';
import { avg_month_length } from '../calendar/calendar_functions';

const month = (length, interval = 1) => ({ type: 'month', length, interval, offset: 0 });

describe('avg_month_length', () => {
    it('averages the months, spreading leap days across them', () => {
        const leap_day = { interval: '4', offset: 0, timespan: 0 };

        expect(avg_month_length([month(30), month(31)], [])).toBe(30.5);
        expect(avg_month_length([month(30), month(31)], [leap_day])).toBe(30.625);
    });

    it('ignores intercalary timespans', () => {
        expect(avg_month_length([month(30), { type: 'intercalary', length: 5, interval: 1 }], [])).toBe(30);
    });

    it('is 0, not NaN or Infinity, when there are no months yet', () => {
        expect(avg_month_length([], [])).toBe(0);
        expect(avg_month_length([{ type: 'intercalary', length: 5, interval: 1 }], [])).toBe(0);
        expect(avg_month_length([], [{ interval: '4', offset: 0, timespan: 0 }])).toBe(0);
    });
});

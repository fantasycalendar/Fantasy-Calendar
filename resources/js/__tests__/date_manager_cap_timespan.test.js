import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { date_manager, convert_year } from '../calendar/calendar_functions.js';

/**
 * When the day doesn't fit the month (the month was shortened, or a year
 * change lands on a shorter Feb), the day is capped to the month. Only a month
 * that doesn't exist that year moves the date to another month.
 */
const gregorian = JSON.parse(readFileSync(
    resolve(__dirname, '../../../database/seeders/presets/gregorian.json'),
    'utf-8',
));

const JAN = 0, FEB = 1, DEC = 11;

describe('date_manager.reconcileCalendarChange', () => {
    it('caps the day when the current month gets shorter', () => {
        const static_data = structuredClone(gregorian.static_data);
        const manager = new date_manager(static_data, 2023, JAN, 31);

        const shortened = structuredClone(static_data);
        shortened.year_data.timespans[JAN].length = 30;

        expect(manager.reconcileCalendarChange(shortened, { year: 2023, timespan: JAN, day: 31 }))
            .toMatchObject({ year: 2023, timespan: JAN, day: 30 });
    });

    it('moves to the last month when the current month no longer exists that year', () => {
        const static_data = structuredClone(gregorian.static_data);
        const manager = new date_manager(static_data, 2023, FEB, 10);

        // February now only appears every other year, and not in 2023.
        const changed = structuredClone(static_data);
        changed.year_data.timespans[FEB].interval = 2;
        changed.year_data.timespans[FEB].offset = 0;

        const result = manager.reconcileCalendarChange(changed, { year: 2023, timespan: FEB, day: 10 });

        expect(result.timespan).toBe(DEC);
        expect(result.day).toBe(31);
    });
});

describe('date_manager year setter', () => {
    it('caps the day instead of jumping to the last month', () => {
        const static_data = gregorian.static_data;
        const manager = new date_manager(static_data, 2024, FEB, 29);

        manager.year = convert_year(static_data, 2025);

        expect([manager.adjusted_year, manager.timespan, manager.day]).toEqual([2025, FEB, 28]);
    });
});

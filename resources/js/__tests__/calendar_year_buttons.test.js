// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import Calendar from '../calendar.js';

/**
 * The year buttons must step over year 0 on calendars without one: display
 * years 1 and 0 are the same year there, so "previous year" from year 1 has
 * to land on -1.
 */
const gregorian = JSON.parse(readFileSync(
    resolve(__dirname, '../../../database/seeders/presets/gregorian.json'),
    'utf-8',
));

function makeCalendar(year, { year_zero_exists = false } = {}) {
    const calendar = new Calendar();
    calendar.static_data = structuredClone(gregorian.static_data);
    calendar.static_data.settings.year_zero_exists = year_zero_exists;
    calendar.dynamic_data = { year, timespan: 5, day: 10, hour: 0, minute: 0 };
    calendar.preview_date = { year, timespan: 5, day: 10, follow: false };
    calendar.dispatch = vi.fn();
    return calendar;
}

const dispatched = (calendar) => calendar.dispatch.mock.calls.at(-1)[1].calendar;

describe('current date year buttons', () => {
    it('goes from year 1 to -1 without year zero', () => {
        const calendar = makeCalendar(1);
        calendar.decrement_current_year();
        expect(dispatched(calendar).dynamic_data).toMatchObject({ year: -1, timespan: 5, day: 10 });
    });

    it('goes from year -1 to 1 without year zero', () => {
        const calendar = makeCalendar(-1);
        calendar.increment_current_year();
        expect(dispatched(calendar).dynamic_data).toMatchObject({ year: 1, timespan: 5, day: 10 });
    });

    it('goes through year 0 when it exists', () => {
        const calendar = makeCalendar(1, { year_zero_exists: true });
        calendar.decrement_current_year();
        expect(dispatched(calendar).dynamic_data).toMatchObject({ year: 0, timespan: 5, day: 10 });
    });
});

describe('selected date year buttons', () => {
    it('goes from year 1 to -1 without year zero', () => {
        const calendar = makeCalendar(1);
        calendar.decrement_selected_year();
        expect(dispatched(calendar).preview_date).toMatchObject({ year: -1, timespan: 5, day: 10, follow: false });
    });

    it('goes from year -1 to 1 without year zero', () => {
        const calendar = makeCalendar(-1);
        calendar.increment_selected_year();
        expect(dispatched(calendar).preview_date).toMatchObject({ year: 1, timespan: 5, day: 10 });
    });

    it('goes from year 0 to -1 when year zero exists', () => {
        const calendar = makeCalendar(0, { year_zero_exists: true });
        calendar.decrement_selected_year();
        expect(dispatched(calendar).preview_date).toMatchObject({ year: -1, timespan: 5, day: 10 });
    });

    it('keeps the follow flag it is given', () => {
        const calendar = makeCalendar(5);
        calendar.increment_selected_year(true);
        expect(dispatched(calendar).preview_date).toMatchObject({ year: 6, follow: true });
    });
});

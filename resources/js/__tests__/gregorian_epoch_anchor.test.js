import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { calendar_data_generator } from '../calendar/calendar_workers';
import { convert_year, evaluate_calendar_start } from '../calendar/calendar_functions';

/**
 * Known-answer tests for the date <-> epoch math, using the Gregorian preset
 * against JavaScript's own (proleptic) Gregorian calendar. Epoch 0 is
 * 1 January, year 1, so a date's epoch is the number of days since then.
 */
const gregorian = JSON.parse(readFileSync(
    resolve(__dirname, '../../../database/seeders/presets/gregorian.json'),
    'utf-8',
));
const static_data = gregorian.static_data;

const DAY = 24 * 60 * 60 * 1000;

function utc(year, month, day) {
    const date = new Date(Date.UTC(2000, month, day));
    date.setUTCFullYear(year);
    return date;
}

function realEpoch(year, month, day) {
    return Math.round((utc(year, month, day) - utc(1, 0, 1)) / DAY);
}

// month is 0-based, as in the calendar's timespan index.
const epochOf = (year, month, day) =>
    evaluate_calendar_start(static_data, convert_year(static_data, year), month, day).epoch;

const DATES = [
    [1, 0, 1],
    [1, 11, 31],
    [4, 1, 29],       // first leap day
    [100, 2, 1],      // 100 is not a leap year
    [400, 1, 29],     // 400 is
    [1582, 9, 15],
    [1900, 2, 1],     // not a leap year
    [2000, 1, 29],    // is
    [2020, 0, 1],
    [2020, 1, 29],
    [2020, 2, 1],
    [2024, 11, 31],
    [2026, 3, 6],
    [2100, 2, 1],     // not a leap year
];

describe('Gregorian date -> epoch', () => {
    it('epoch 0 is 1 January, year 1', () => {
        expect(epochOf(1, 0, 1)).toBe(0);
    });

    it('matches known day counts', () => {
        expect(epochOf(2020, 0, 1)).toBe(737424);
        expect(epochOf(2026, 0, 1)).toBe(739616);
    });

    it.each(DATES)('%i-%i-%i matches the real Gregorian calendar', (year, month, day) => {
        expect(epochOf(year, month, day)).toBe(realEpoch(year, month, day));
    });

    it('has a 29 February exactly in leap years', () => {
        for (const year of [1900, 1999, 2000, 2019, 2020, 2100, 2400]) {
            const isLeap = utc(year, 1, 29).getUTCMonth() === 1;
            const februaryLength = epochOf(year, 2, 1) - epochOf(year, 1, 1);
            expect(februaryLength, `February ${year}`).toBe(isLeap ? 29 : 28);
        }
    });
});

describe('Gregorian epoch -> date', () => {
    it('round-trips every day of a leap year and its neighbours, with real weekdays', async () => {
        Object.assign(calendar_data_generator, {
            static_data: structuredClone(static_data),
            dynamic_data: structuredClone(gregorian.dynamic_data),
            owner: true,
            events: [],
            event_categories: [],
        });
        const start = convert_year(static_data, 2019);

        const result = await calendar_data_generator.run_future(start, start + 3, false);

        let checked = 0;
        for (let epoch = result.start_epoch; epoch <= result.end_epoch; epoch++) {
            const data = result.epoch_data[epoch];
            const real = new Date(utc(1, 0, 1).getTime() + epoch * DAY);

            expect([data.year, data.timespan_index, data.day], `epoch ${epoch}`)
                .toEqual([real.getUTCFullYear(), real.getUTCMonth(), real.getUTCDate()]);
            expect(data.week_day_name, `epoch ${epoch}`)
                .toBe(real.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }));
            checked++;
        }

        expect(checked).toBe(365 + 366 + 365);
    });
});

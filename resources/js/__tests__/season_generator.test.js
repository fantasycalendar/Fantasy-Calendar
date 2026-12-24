import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { calendar_data_generator } from '../calendar/calendar_workers';
import { convert_year } from '../calendar/calendar_functions';

/**
 * Season and weather generation (calendar_season_generator.js), exercised the
 * way the app does: generating a year with seasons enabled. The seeded
 * Gregorian preset has periodic seasons: Winter (sunrise 9:00, sunset 18:00)
 * and Summer (7:00, 20:00), each half a year, transitioning gradually.
 */
const gregorian = JSON.parse(readFileSync(
    resolve(__dirname, '../../../database/seeders/presets/gregorian.json'),
    'utf-8',
));

const WINTER_DAY = 18 - 9;
const SUMMER_DAY = 20 - 7;

// Generation reports progress the way a worker would.
globalThis.postMessage = () => {};

async function generateYear(year) {
    Object.assign(calendar_data_generator, {
        static_data: structuredClone(gregorian.static_data),
        dynamic_data: structuredClone(gregorian.dynamic_data),
        owner: true,
        events: [],
        event_categories: [],
    });

    const start = convert_year(gregorian.static_data, year);
    const result = await calendar_data_generator.run_future(start, start + 1, true);

    const days = [];
    for (let epoch = result.start_epoch; epoch <= result.end_epoch; epoch++) {
        days.push({ epoch, ...result.epoch_data[epoch] });
    }
    return days;
}

// The normal rendering path (run()), which, unlike the event tester's
// run_future(), also generates weather.
async function renderYear(year) {
    const dynamic_data = { ...structuredClone(gregorian.dynamic_data), year };
    const result = await calendar_data_generator.run({
        static_data: structuredClone(gregorian.static_data),
        dynamic_data,
        owner: true,
        events: [],
        event_categories: [],
    });

    expect(result.processed_weather).toBe(true);

    const days = [];
    for (let epoch = result.year_data.start_epoch; epoch <= result.year_data.end_epoch; epoch++) {
        days.push({ epoch, ...result.epoch_data[epoch] });
    }
    return days;
}

const dayLength = (day) => day.season.time.sunset.data - day.season.time.sunrise.data;
const dateOf = (day) => [day.timespan_index, day.day];

describe('season generation (periodic Gregorian)', () => {
    let days;

    beforeAll(async () => {
        days = await generateYear(2026);
    });

    it('gives every day of the year a season', () => {
        expect(days).toHaveLength(365);
        for (const day of days) {
            expect(['Winter', 'Summer'], `day ${dateOf(day)}`).toContain(day.season.season_name);
            expect(day.season.season_index).toBe(day.season.season_name === 'Winter' ? 0 : 1);
        }
    });

    it('marks one high solstice, on the longest day, with the Summer times exactly', () => {
        const solstices = days.filter((day) => day.season.high_solstice);

        expect(solstices.map(dateOf)).toEqual([[5, 21]]);
        expect(solstices[0].season.time.sunrise.string).toBe('7:00');
        expect(solstices[0].season.time.sunset.string).toBe('20:00');
        expect(Math.max(...days.map(dayLength))).toBeCloseTo(SUMMER_DAY, 6);
    });

    it('marks one low solstice, half a year later, on the shortest day', () => {
        const high = days.find((day) => day.season.high_solstice);
        const solstices = days.filter((day) => day.season.low_solstice);

        expect(solstices).toHaveLength(1);
        expect(solstices[0].epoch - high.epoch).toBeGreaterThanOrEqual(182);
        expect(solstices[0].epoch - high.epoch).toBeLessThanOrEqual(183);
        expect(dayLength(solstices[0])).toBeCloseTo(WINTER_DAY, 1);
        expect(Math.min(...days.map(dayLength))).toBeCloseTo(dayLength(solstices[0]), 6);
    });

    it('marks one rising and one falling equinox, each about halfway between the solstices', () => {
        const rising = days.filter((day) => day.season.rising_equinox);
        const falling = days.filter((day) => day.season.falling_equinox);
        const high = days.find((day) => day.season.high_solstice);

        expect(rising).toHaveLength(1);
        expect(falling).toHaveLength(1);
        expect(rising[0].epoch).toBeLessThan(high.epoch);
        expect(falling[0].epoch).toBeGreaterThan(high.epoch);

        const midway = (WINTER_DAY + SUMMER_DAY) / 2;
        expect(Math.abs(dayLength(rising[0]) - midway)).toBeLessThan(0.1);
        expect(Math.abs(dayLength(falling[0]) - midway)).toBeLessThan(0.1);
    });

    it('lengthens days towards the high solstice and shortens them after', () => {
        const high = days.findIndex((day) => day.season.high_solstice);
        const low = days.findIndex((day) => day.season.low_solstice);

        for (let i = 1; i < days.length; i++) {
            const change = dayLength(days[i]) - dayLength(days[i - 1]);
            const lengthening = i <= high || i > low;
            if (lengthening) {
                expect(change, `day ${dateOf(days[i])}`).toBeGreaterThanOrEqual(-1e-9);
            } else {
                expect(change, `day ${dateOf(days[i])}`).toBeLessThanOrEqual(1e-9);
            }
        }
    });

    it('keeps sunrise and sunset within the two seasons\' times', () => {
        for (const day of days) {
            expect(day.season.time.sunrise.data).toBeGreaterThanOrEqual(7 - 1e-9);
            expect(day.season.time.sunrise.data).toBeLessThanOrEqual(9 + 1e-9);
            expect(day.season.time.sunset.data).toBeGreaterThanOrEqual(18 - 1e-9);
            expect(day.season.time.sunset.data).toBeLessThanOrEqual(20 + 1e-9);
        }
    });

    it('formats every sunrise and sunset as hours:minutes, never ":60"', () => {
        const format = (time) => {
            const minutes = Math.round(time * 60);
            return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
        };

        for (const day of days) {
            expect(day.season.time.sunrise.string, `day ${dateOf(day)}`).toBe(format(day.season.time.sunrise.data));
            expect(day.season.time.sunset.string, `day ${dateOf(day)}`).toBe(format(day.season.time.sunset.data));
        }
    });

    it('formats times as hours:minutes', () => {
        const day = days.find((day) => day.timespan_index === 0 && day.day === 1);

        const minutes = Math.round(day.season.time.sunrise.data * 60);
        const expected = `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
        expect(day.season.time.sunrise.string).toBe(expected);
    });
});

describe('weather generation (periodic Gregorian)', () => {
    it('is skipped by the event tester, which only needs seasons', async () => {
        const days = await generateYear(2026);

        expect(days.every((day) => day.weather === undefined)).toBe(true);
    });

    it('gives every rendered day weather', async () => {
        const days = await renderYear(2026);

        for (const day of days) {
            expect(day.weather, `day ${dateOf(day)}`).toBeDefined();
            expect(Number.isFinite(day.weather.temperature.metric.actual), `day ${dateOf(day)}`).toBe(true);
        }
    });

    it('is warmer on average around the high solstice than the low one', async () => {
        const days = await renderYear(2026);
        const high = days.findIndex((day) => day.season.high_solstice);
        const low = days.findIndex((day) => day.season.low_solstice);
        const around = (index) => days.slice(Math.max(0, index - 15), index + 15)
            .reduce((sum, day) => sum + day.weather.temperature.metric.actual, 0) / 30;

        expect(around(high)).toBeGreaterThan(around(low));
    });

    it('is the same every time for the same calendar (seeded)', async () => {
        const first = (await renderYear(2026)).map((day) => [day.season, day.weather]);
        const second = (await renderYear(2026)).map((day) => [day.season, day.weather]);

        expect(second).toEqual(first);
    });
});

describe('season data does not depend on the generated window', () => {
    async function seasonsOfYear(year, fromYear) {
        Object.assign(calendar_data_generator, {
            static_data: structuredClone(gregorian.static_data),
            dynamic_data: structuredClone(gregorian.dynamic_data),
            owner: true,
            events: [],
            event_categories: [],
        });
        const start = convert_year(gregorian.static_data, fromYear);
        const result = await calendar_data_generator.run_future(start, convert_year(gregorian.static_data, year) + 1, true);

        return Object.values(result.epoch_data)
            .filter((day) => day.year === year)
            .map((day) => [day.timespan_index, day.day, day.season]);
    }

    it.each([2025, 2026, 2027, 2028])('%i is the same generated alone or after earlier years', async (year) => {
        const alone = await seasonsOfYear(year, year);

        expect(await seasonsOfYear(year, year - 1)).toEqual(alone);
        expect(await seasonsOfYear(year, year - 3)).toEqual(alone);
    });

    it('a rendered year has the same seasons with or without long-lookback events', async () => {
        const events = JSON.parse(readFileSync(resolve(__dirname, '../../../database/seeders/presets/gregorian-events.json'), 'utf-8'));
        const render = async (events) => {
            const result = await calendar_data_generator.run({
                static_data: structuredClone(gregorian.static_data),
                dynamic_data: { ...structuredClone(gregorian.dynamic_data), year: 2026 },
                owner: true,
                events: structuredClone(events),
                event_categories: [],
            });
            const days = [];
            for (let epoch = result.year_data.start_epoch; epoch <= result.year_data.end_epoch; epoch++) {
                days.push(result.epoch_data[epoch].season);
            }
            return days;
        };

        const plain = await render([]);
        expect(await render(events)).toEqual(plain);

        const rising = plain.findIndex((season) => season.rising_equinox);
        expect(rising).toBe(31 + 28 + 22); // 23 March
    });
});

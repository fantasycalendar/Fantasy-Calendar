// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { normalizeStaticDataNumbers } from '../calendar/static_data_numbers.js';
import Calendar from '../calendar.js';

/**
 * Number inputs bound with plain x-model store strings, and the season
 * generator adds several of these values ("91" + "0" -> "910", a string seed
 * gives entirely different weather). Inputs must bind with .number, and data
 * already saved as strings (beta shares the production database) is turned
 * back into numbers when it reaches the store.
 */

const time = (sr, sm, ss, sm2) => ({
    sunrise: { hour: sr, minute: sm },
    sunset: { hour: ss, minute: sm2 },
});

function stringlyStaticData() {
    return {
        seasons: {
            data: [
                { name: 'Winter', duration: '10', transition_length: '91.5', time: time('9', '0', '18', '30') },
            ],
            locations: [
                { name: 'Here', seasons: [{ time: time('7', '15', '20', '45') }] },
            ],
            global_settings: { season_offset: '-12', weather_offset: '56', seed: '826116802' },
        },
        cycles: { format: '', data: [{ length: '12', offset: '3', names: ['Rat'] }] },
        moons: [{ name: 'Luna', cycle: '29.5', shift: '10' }],
    };
}

describe('normalizeStaticDataNumbers', () => {
    it('turns numeric strings back into numbers', () => {
        const data = stringlyStaticData();
        normalizeStaticDataNumbers(data);

        expect(data.seasons.data[0]).toMatchObject({
            duration: 10,
            transition_length: 91.5,
            time: time(9, 0, 18, 30),
        });
        expect(data.seasons.locations[0].seasons[0].time).toEqual(time(7, 15, 20, 45));
        expect(data.seasons.global_settings).toMatchObject({
            season_offset: -12,
            weather_offset: 56,
            seed: 826116802,
        });
        expect(data.cycles.data[0]).toMatchObject({ length: 12, offset: 3 });
        expect(data.moons[0]).toMatchObject({ cycle: 29.5, shift: 10 });
    });

    it('leaves empty, null and non-numeric values alone', () => {
        const data = stringlyStaticData();
        data.seasons.data[0].duration = '';
        data.seasons.data[0].transition_length = null;
        data.cycles.data[0].length = 'abc';

        normalizeStaticDataNumbers(data);

        expect(data.seasons.data[0].duration).toBe('');
        expect(data.seasons.data[0].transition_length).toBeNull();
        expect(data.cycles.data[0].length).toBe('abc');
    });

    it('tolerates calendars without seasons, cycles or moons', () => {
        expect(() => normalizeStaticDataNumbers({})).not.toThrow();
        expect(() => normalizeStaticDataNumbers({ seasons: { data: [{ name: 'x' }] } })).not.toThrow();
        expect(() => normalizeStaticDataNumbers(undefined)).not.toThrow();
    });
});

describe('Calendar store', () => {
    it('normalizes static_data on initialize', () => {
        const calendar = new Calendar();
        calendar.initialize({ static_data: stringlyStaticData() });

        expect(calendar.static_data.seasons.data[0].transition_length).toBe(91.5);
        expect(calendar.static_data.seasons.global_settings.seed).toBe(826116802);
    });

    it('normalizes static_data that arrives through update', () => {
        const calendar = new Calendar();
        calendar.static_data = { year_data: { timespans: [], global_week: [] } };
        calendar.dynamic_data = {};
        calendar.dispatch = vi.fn();

        calendar.update({ 'static_data.seasons': stringlyStaticData().seasons });

        expect(calendar.static_data.seasons.data[0].duration).toBe(10);
        expect(calendar.static_data.seasons.global_settings.season_offset).toBe(-12);
    });
});

describe('number inputs', () => {
    const blade = (name) => readFileSync(
        resolve(__dirname, `../../views/components/${name}.blade.php`),
        'utf-8',
    );

    it.each([
        ['seasons-collapsible', 'season.transition_length'],
        ['seasons-collapsible', 'season.duration'],
        ['seasons-collapsible', 'season.time.sunrise.hour'],
        ['seasons-collapsible', 'season.time.sunrise.minute'],
        ['seasons-collapsible', 'season.time.sunset.hour'],
        ['seasons-collapsible', 'season.time.sunset.minute'],
        ['seasons-collapsible', 'settings.season_offset'],
        ['weather-collapsible', 'weather.seed'],
        ['cycles-collapsible', 'cycle.length'],
        ['cycles-collapsible', 'cycle.offset'],
        ['moons-collapsible', 'cycle'],
        ['moons-collapsible', 'shift'],
    ])('%s binds %s as a number', (file, field) => {
        const bindings = [...blade(file).matchAll(/x-model([.\w]*)=["']([^"']+)["']/g)]
            .filter(([, , expression]) => expression === field);

        expect(bindings.length).toBeGreaterThan(0);
        for (const [, modifiers] of bindings) {
            expect(modifiers).toContain('.number');
        }
    });
});

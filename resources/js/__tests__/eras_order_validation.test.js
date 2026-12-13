// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import erasCollapsible from '../calendar/eras_collapsible.js';
import Calendar from '../calendar.js';

/**
 * Two eras can't start on the same date, and two eras that end their years
 * can't both do so in the same year.
 */
const gregorian = JSON.parse(readFileSync(
    resolve(__dirname, '../../../database/seeders/presets/gregorian.json'),
    'utf-8',
));

function era(name, year, timespan, day, settings = {}) {
    return {
        name,
        settings: { starting_era: false, ends_year: false, ...settings },
        date: { year, timespan, day },
    };
}

function validate(eras) {
    const store = new Calendar();
    store.static_data = structuredClone(gregorian.static_data);

    const component = erasCollapsible();
    component.$store = { calendar: store };
    component.months = store.static_data.year_data.timespans;
    component.eras = eras;
    return component.validateEraDate().map(error => error.message);
}

describe('era order validation', () => {
    it('reports two eras on the same date', () => {
        expect(validate([era('First', 2020, 3, 5), era('Second', 2020, 3, 5)]))
            .toEqual(['Eras "First" and "Second" cannot share a date']);
    });

    it('reports two year-ending eras in the same year', () => {
        expect(validate([
            era('First', 2020, 1, 5, { ends_year: true }),
            era('Second', 2020, 6, 10, { ends_year: true }),
        ])).toEqual(['Eras "First" and "Second" cannot both end the same year']);
    });

    it('checks neighbours by date, whatever order the list is in', () => {
        expect(validate([
            era('Late', 2030, 0, 1),
            era('A', 2020, 3, 5),
            era('B', 2020, 3, 5),
        ])).toEqual(['Eras "A" and "B" cannot share a date']);
    });

    it('accepts distinct dates, one year-ending era per year, and ignores the starting era', () => {
        expect(validate([
            era('Start', 2020, 3, 5, { starting_era: true, ends_year: true }),
            era('One', 2020, 3, 5, { ends_year: true }),
            era('Two', 2021, 3, 5, { ends_year: true }),
            era('Three', 2021, 3, 6),
        ])).toEqual([]);
    });
});

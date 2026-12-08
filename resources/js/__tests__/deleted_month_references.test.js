// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import leapDaysCollapsible from '../calendar/leap_days_collapsible.js';
import erasCollapsible from '../calendar/eras_collapsible.js';
import Calendar from '../calendar.js';

/**
 * Leap days and eras store the index of their month. When that month is
 * deleted, their sections must report it instead of throwing, so the user can
 * pick another month.
 */
const gregorian = JSON.parse(readFileSync(
    resolve(__dirname, '../../../database/seeders/presets/gregorian.json'),
    'utf-8',
));

const twoMonths = () => structuredClone(gregorian.static_data.year_data.timespans.slice(0, 2));

describe('leap days on a deleted month', () => {
    function makeComponent(timespan) {
        const component = leapDaysCollapsible();
        component.timespans = twoMonths();
        component.weekdays = ['Monday', 'Tuesday'];
        component.leap_days = [{ name: 'Leap Day', interval: '400,!100,4', offset: 0, timespan, intercalary: false }];
        return component;
    }

    it('reports the missing month', () => {
        const messages = makeComponent(5).validateLeapDayMonths().map(error => error.message);

        expect(messages).toEqual(['Leap day "Leap Day" is now on a non-existent month!']);
    });

    it('reports nothing for a leap day on an existing month', () => {
        expect(makeComponent(1).validateLeapDayMonths()).toEqual([]);
    });

    it('validates when the months change', () => {
        expect(Object.keys(makeComponent(5).validators)).toContain('timespans');
    });

    it('renders without throwing', () => {
        const component = makeComponent(5);

        expect(component.getLeapdayValidDays(component.leap_days[0])).toBe(0);
        expect(component.getLeapDayIntervalText(component.leap_days[0])).toEqual([]);
        expect(() => component.updateIntervalTexts()).not.toThrow();
    });
});

describe('eras on a deleted month', () => {
    function makeComponent(timespan) {
        const store = new Calendar();
        store.static_data = structuredClone(gregorian.static_data);
        store.static_data.year_data.timespans = twoMonths();

        const component = erasCollapsible();
        component.$store = { calendar: store };
        component.months = store.static_data.year_data.timespans;
        component.eras = [{ name: 'New Age', settings: {}, date: { year: 2020, timespan, day: 1 } }];
        return component;
    }

    it('reports the missing month instead of throwing', () => {
        const messages = makeComponent(5).validateEraDate().map(error => error.message);

        expect(messages).toEqual(['Era "New Age" doesn\'t have a valid month.']);
    });

    it('reports nothing for an era on an existing month', () => {
        expect(makeComponent(1).validateEraDate()).toEqual([]);
    });
});

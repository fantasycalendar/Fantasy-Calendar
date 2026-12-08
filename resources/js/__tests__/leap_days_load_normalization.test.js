import { describe, it, expect } from 'vitest';
import leapDaysCollapsible from '../calendar/leap_days_collapsible.js';

/**
 * Loading the leap days section must not rewrite saved leap days: anything it
 * changes is sent back to the store and looks like an unsaved edit (and on a
 * linked calendar, a structure change the server refuses). Tidying up (sorting
 * interval terms, a default added-weekday name) only applies to leap days the
 * user just changed.
 */
const timespans = [{ name: 'January', length: 31, interval: 1, offset: 0 }, { name: 'February', length: 28, interval: 1, offset: 0 }];

function leapDay(overrides = {}) {
    return {
        _id: 'row-1',
        name: 'Leap Day',
        intercalary: false,
        timespan: 1,
        adds_week_day: false,
        day: 0,
        week_day: '',
        interval: '4,!100,400',
        offset: 0,
        ...overrides,
    };
}

function makeComponent(stored) {
    const component = leapDaysCollapsible();
    component.$store = { calendar: { static_data: { year_data: { leap_days: stored, timespans } } } };
    component.timespans = timespans;
    component.leap_days = structuredClone(stored);
    return component;
}

function load(component) {
    component.changeHandlers.leap_days.bind(component)(component.leap_days, []);
    component.loaded();
}

describe('leap days section on load', () => {
    it('leaves an unsorted interval as saved', () => {
        const component = makeComponent([leapDay()]);

        load(component);

        expect(component.leap_days[0].interval).toBe('4,!100,400');
    });

    it('leaves an empty added-weekday name as saved', () => {
        const component = makeComponent([leapDay(), leapDay({ _id: 'row-2', adds_week_day: true })]);

        load(component);

        expect(component.leap_days.map(day => day.week_day)).toEqual(['', '']);
    });

    it('still explains the interval', () => {
        const component = makeComponent([leapDay()]);

        load(component);

        expect(component.interval_main_texts[0]).toBeTruthy();
    });
});

describe('leap days section on user edits', () => {
    it('sorts an interval the user changed', () => {
        const component = makeComponent([leapDay({ interval: '400,!100,4' })]);

        component.leap_days[0].interval = '4,!100,400';
        component.changeHandlers.leap_days.bind(component)(component.leap_days, []);

        expect(component.leap_days[0].interval).toBe('400,!100,4');
    });

    it('names the added weekday when the user turns it on', () => {
        const component = makeComponent([leapDay()]);

        component.leap_days[0].adds_week_day = true;
        component.changeHandlers.leap_days.bind(component)(component.leap_days, []);

        expect(component.leap_days[0].week_day).toBe('Leap Day week day');
    });

    it('does not overwrite a name the user gave the added weekday', () => {
        const component = makeComponent([leapDay()]);

        component.leap_days[0].adds_week_day = true;
        component.leap_days[0].week_day = 'Moonday';
        component.changeHandlers.leap_days.bind(component)(component.leap_days, []);

        expect(component.leap_days[0].week_day).toBe('Moonday');
    });
});

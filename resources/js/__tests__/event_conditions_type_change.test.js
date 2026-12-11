// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import eventConditionsComponent from '../calendar/event_conditions_component.js';
import { condition_mapping } from '../calendar/calendar_variables.js';
import { _event_condition_check_for_testing as event_condition_check } from '../calendar/preset_parsers.js';
import { escapeHtml } from '../escape-html.js';

/**
 * Changing a condition's type resets its values. They must reset to what the
 * inputs then display (a select's first option, a number's default), so the
 * saved condition matches what the user sees and is valid.
 */
const presets = resolve(__dirname, '../../../database/seeders/presets');
const gregorian = JSON.parse(readFileSync(resolve(presets, 'gregorian.json'), 'utf-8'));

function makeComponent() {
    const static_data = structuredClone(gregorian.static_data);
    static_data.cycles = { format: '', data: [{ length: 1, offset: 0, names: ['Rat', 'Ox'] }] };
    static_data.seasons.locations = [{ name: 'Home' }];
    static_data.moons = static_data.moons.length ? static_data.moons : [{ name: 'Moon', granularity: 8, cycle: 29.5, shift: 0 }];

    const component = eventConditionsComponent();
    component.$dispatch = vi.fn();
    component.$nextTick = vi.fn();
    component.$store = {
        calendar: {
            static_data,
            events: [{ name: 'Other' }, { name: 'This' }],
            get_timespans_in_year_as_select_options: () => static_data.year_data.timespans.map((month) => ({ name: month.name })),
            // Like the real store: no month yet, no days.
            get_days_in_timespan_in_year_as_select_options: (year, month) =>
                Number.isInteger(month) ? ['Day 1', 'Day 2', 'Day 3'] : [],
        },
    };
    component.currentEventIndex = 1;
    return component;
}

const typeSelect = (group, value) => ({
    value: String(value),
    selectedIndex: 0,
    options: [{ parentElement: { label: group } }],
    dataset: {},
});

function displayed(component, condition) {
    const container = document.createElement('div');
    container.innerHTML = component.renderConditionOptions(condition);
    return [...container.querySelectorAll('select, input')].map((element) =>
        element.tagName === 'SELECT' ? element.querySelector('option')?.value : element.getAttribute('value'));
}

const cases = Object.entries(condition_mapping).flatMap(([type, comparisons]) =>
    comparisons.map((comparison, index) => [type, index, comparison.label]));

describe('changing a condition type', () => {
    window.sanitizeHtml = escapeHtml;

    it.each(cases)('%s #%i (%s) resets to valid values', (type, comparison) => {
        const component = makeComponent();
        component.source = [['Year', '0', ['2020']]];
        const condition = component.condition_tree[0];

        component.handleConditionTypeChanged({ target: typeSelect(type, comparison) }, condition.id);

        const [stored] = component.source;
        expect(event_condition_check([stored]), JSON.stringify(stored)).toBe(true);
    });

    it('resets a select to the option it shows', () => {
        const component = makeComponent();
        component.source = [['Month', '0', ['5']]];
        const condition = component.condition_tree[0];

        component.handleConditionTypeChanged({ target: typeSelect('Month', 1) }, condition.id);

        expect(component.source[0]).toEqual(['Month', '1', ['0']]);
        expect(displayed(component, condition)[0]).toBe('0');
    });

    it('resets a number to its default', () => {
        const component = makeComponent();
        component.source = [['Month', '0', ['5']]];
        const condition = component.condition_tree[0];

        // "Month number is exactly" — a number input with default 1.
        const numberComparison = condition_mapping.Month.findIndex((option) => option.elements[0][0] === 'number');
        component.handleConditionTypeChanged({ target: typeSelect('Month', numberComparison) }, condition.id);

        expect(component.source[0][2][0]).toBe(condition_mapping.Month[numberComparison].elements[0][3]);
    });

    it('resets every part of a date, including the day', () => {
        const component = makeComponent();
        component.source = [['Year', '0', ['2020']]];
        const condition = component.condition_tree[0];

        component.handleConditionTypeChanged({ target: typeSelect('Date', 0) }, condition.id);

        expect(component.source[0]).toEqual(['Date', '0', ['1', '0', '1']]);
    });

    it('keeps values when re-selecting the same type and comparison', () => {
        const component = makeComponent();
        component.source = [['Month', '0', ['5']]];
        const condition = component.condition_tree[0];

        component.handleConditionTypeChanged({ target: typeSelect('Month', 0) }, condition.id);

        expect(component.source[0]).toEqual(['Month', '0', ['5']]);
    });

    it('renders intercalary-day conditions without a visible input', () => {
        const component = makeComponent();
        component.source = [['Day', '0', ['1']]];
        const condition = component.condition_tree[0];
        const intercalary = condition_mapping.Day.findIndex((option) => option.elements[0][0] === 'boolean');

        component.handleConditionTypeChanged({ target: typeSelect('Day', intercalary) }, condition.id);

        expect(component.source[0][2]).toEqual(['1']);
        expect(component.renderConditionOptions(condition)).toContain('type="hidden"');
    });
});

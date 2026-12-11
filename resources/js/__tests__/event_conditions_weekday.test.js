// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import eventConditionsComponent from '../calendar/event_conditions_component.js';
import { conditionsWithWeekdayNames } from '../calendar/event_index.js';
import { escapeHtml } from '../escape-html.js';

/**
 * Weekday conditions store the weekday's name, which may come from a month's
 * custom week. Rendering the editor must not rewrite them, and every weekday
 * the calendar has must be selectable.
 */
const gregorian = JSON.parse(readFileSync(
    resolve(__dirname, '../../../database/seeders/presets/gregorian.json'),
    'utf-8',
));

function makeStaticData() {
    const static_data = structuredClone(gregorian.static_data);
    static_data.year_data.timespans[1].week = ['Firstday', 'Monday', "Moon's Day"];
    return static_data;
}

function makeComponent(source) {
    const static_data = makeStaticData();
    const component = eventConditionsComponent();
    component.$dispatch = vi.fn();
    component.$nextTick = vi.fn();
    component.$store = { calendar: { static_data, events: [] } };
    component.source = source;
    return component;
}

function weekdaySelect(component) {
    const container = document.createElement('div');
    container.innerHTML = component.renderConditionOptions(component.condition_tree[0]);
    return container.querySelector('select');
}

describe('weekday conditions in the editor', () => {
    window.sanitizeHtml = escapeHtml;

    it('offers global and custom month weekdays once each, by name', () => {
        const component = makeComponent([['Weekday', '0', ['Monday']]]);

        const options = [...weekdaySelect(component).options].map((option) => option.value);

        expect(options).toEqual([
            'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
            'Firstday', "Moon's Day",
        ]);
    });

    it('leaves a custom month weekday untouched when rendering', () => {
        const component = makeComponent([['Weekday', '1', ["Moon's Day"]]]);

        const select = weekdaySelect(component);

        expect(component.source).toEqual([['Weekday', '1', ["Moon's Day"]]]);
        expect(select.querySelector('option[selected]').value).toBe("Moon's Day");
    });

    it('keeps a weekday that no longer exists as an option instead of replacing it', () => {
        const component = makeComponent([['Weekday', '0', ['Caturday']]]);

        const select = weekdaySelect(component);

        expect(component.source).toEqual([['Weekday', '0', ['Caturday']]]);
        expect(select.querySelector('option[selected]').value).toBe('Caturday');
    });

    it('resets to the first weekday name when the condition type changes', () => {
        const component = makeComponent([['Year', '0', ['2020']]]);
        const condition = component.condition_tree[0];

        component.handleConditionTypeChanged({
            target: { value: '0', selectedIndex: 0, options: [{ parentElement: { label: 'Weekday' } }], dataset: {} },
        }, condition.id);

        expect(component.source).toEqual([['Weekday', '0', ['Monday']]]);
    });
});

describe('conditionsWithWeekdayNames', () => {
    const static_data = makeStaticData();

    it('turns stored weekday indices into the names they evaluate as', () => {
        const conditions = [
            ['Weekday', '0', ['2']],
            ['&&'],
            ['', [['Weekday', '1', ['0']]]],
        ];

        expect(conditionsWithWeekdayNames(conditions, static_data)).toEqual([
            ['Weekday', '0', ['Wednesday']],
            ['&&'],
            ['', [['Weekday', '1', ['Monday']]]],
        ]);
        expect(conditions[0]).toEqual(['Weekday', '0', ['2']]);
    });

    it('leaves names, weekday numbers and out-of-range indices alone', () => {
        const conditions = [
            ['Weekday', '0', ["Moon's Day"]],
            ['Weekday', '2', ['3']],
            ['Weekday', '0', ['99']],
        ];

        expect(conditionsWithWeekdayNames(conditions, static_data)).toEqual(conditions);
    });
});

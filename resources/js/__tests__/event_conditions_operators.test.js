// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import eventConditionsComponent from '../calendar/event_conditions_component.js';
import { _event_condition_check_for_testing as event_condition_check } from '../calendar/preset_parsers.js';

/**
 * Operators are stored as written by whichever editor saved them: `&&`, `||`,
 * `NAND`, `XOR`, and `^` (master's XOR between conditions). The dropdown must
 * show each stored value as selected, and keep it unchanged unless the user
 * picks another — x-model selects by value, so it needs an option with exactly
 * that value.
 */
function options(operator) {
    const container = document.createElement('div');
    container.innerHTML = eventConditionsComponent().renderOperator({ id: 'elem1', operator });
    return [...container.querySelectorAll('option')].map((option) => ({
        value: option.value,
        selected: option.hasAttribute('selected'),
        label: option.textContent,
    }));
}

describe('operator dropdown', () => {
    it.each([
        ['&&', 'AND'],
        ['||', 'OR'],
        ['NAND', 'NAND'],
        ['XOR', 'XOR'],
        ['^', 'XOR'],
    ])('shows a stored %s as %s', (operator, label) => {
        const matching = options(operator).filter((option) => option.value === operator);

        expect(matching).toHaveLength(1);
        expect(matching[0].selected).toBe(true);
        expect(matching[0].label).toMatch(new RegExp(`^${label} `));
        expect(options(operator).filter((option) => option.selected)).toHaveLength(1);
    });

    it('describes NAND as what it does: not both', () => {
        const nand = options('&&').find((option) => option.value === 'NAND');

        expect(nand.label).toBe("NAND - they can't both be true");
    });
});

describe('calendar import condition check', () => {
    it.each(['&&', '||', 'NAND', 'XOR', '^'])('accepts the %s operator', (operator) => {
        expect(event_condition_check([['Year', '0', ['1']], [operator], ['Year', '0', ['2']]])).toBe(true);
    });
});

describe('condition markup', () => {
    it('only uses known condition types as CSS classes', () => {
        const component = eventConditionsComponent();
        component.$store = { calendar: { static_data: { moons: [] } } };
        component.renderConditionOptions = () => '';
        const container = document.createElement('div');

        container.innerHTML = component.renderCondition({ id: 'elem1', type: 'Month" onmouseover="alert(1)', comparison: 0, values: [] }, false);
        expect(container.querySelector('[onmouseover]')).toBeNull();

        container.innerHTML = component.renderCondition({ id: 'elem2', type: 'Month', comparison: 0, values: [] }, false);
        expect(container.querySelector('.condition_container').classList).toContain('Month');
    });
});

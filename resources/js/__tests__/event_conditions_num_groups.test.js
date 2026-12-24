import { describe, it, expect, vi } from 'vitest';
import eventConditionsComponent from '../calendar/event_conditions_component.js';

/**
 * "At least N" groups count their children, so their children have no
 * operators between them — unlike normal/not groups, which chain them with
 * operators.
 */
function makeComponent(source) {
    const component = eventConditionsComponent();
    component.$dispatch = vi.fn();
    component.$store = { calendar: { static_data: {} } };
    component.source = source;
    return component;
}

const year = ['Year', '0', ['2020']];
const month = ['Month', '0', ['5']];
const day = ['Day', '0', ['1']];

describe('at-least groups', () => {
    it('round-trip without operators between their children', () => {
        const source = [['2', [year, month, day]]];

        expect(makeComponent(source).source).toEqual(source);
    });

    it('do not gain operators when a condition is added to them', () => {
        const component = makeComponent([['2', [year, month]]]);

        component.addCondition(component.condition_tree[0].id);

        const [, children] = component.source[0];
        expect(children).toHaveLength(3);
        expect(children.every((child) => child.length !== 1)).toBe(true);
    });

    it('get operators between their children when switched to a normal group', () => {
        const component = makeComponent([['2', [year, month, day]]]);

        component.setGroupType(component.condition_tree[0].id, 'normal');

        expect(component.source).toEqual([['', [year, ['&&'], month, ['&&'], day]]]);
    });

    it('drop the operators between their children when switched to', () => {
        const component = makeComponent([['', [year, ['||'], month]]]);

        component.setGroupType(component.condition_tree[0].id, 'num');

        expect(component.source).toEqual([['1', [year, month]]]);
    });

    it('keep the operator after the group itself', () => {
        const source = [['2', [year, month]], ['&&'], day];

        expect(makeComponent(source).source).toEqual(source);
    });
});

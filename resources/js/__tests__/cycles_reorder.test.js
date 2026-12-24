import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const notify = vi.hoisted(() => vi.fn());
vi.mock('../calendar/page_functions.js', () => ({ notify }));
vi.mock('sweetalert2', () => ({ default: {} }));

const { default: cyclesCollapsible } = await import('../calendar/cycles_collapsible.js');

/**
 * Cycles can be reordered (the order decides which {{n}} placeholder each one
 * fills). Event "Cycle" conditions refer to cycles by position, so reordering
 * or deleting cycles warns when any event uses one.
 */
const cycle = (_id) => ({ _id, length: 1, offset: 0, names: [_id] });

function makeComponent(events = []) {
    const component = cyclesCollapsible();
    component.cycles = [cycle('a'), cycle('b'), cycle('c')];
    component.$store = { calendar: { events } };
    return component;
}

const cycleEvent = { name: 'Rat year', data: { conditions: [['', [['Cycle', '0', ['1', '0']]]]] } };
const plainEvent = { name: 'New year', data: { conditions: [['Month', '0', ['0']]] } };

describe('reordering cycles', () => {
    beforeEach(() => notify.mockReset());

    it('moves a cycle', () => {
        const component = makeComponent();

        component.reorderSortable(0, 2);

        expect(component.cycles.map(c => c._id)).toEqual(['b', 'c', 'a']);
    });

    it('is draggable', () => {
        expect(cyclesCollapsible().draggableRef).toBe('cycle-categories-sortable');
    });

    it('warns when events use cycle conditions', () => {
        makeComponent([plainEvent, cycleEvent]).reorderSortable(0, 1);
        expect(notify).toHaveBeenCalledWith(expect.stringContaining('cycle conditions'), 'warning');
    });

    it('also warns when a cycle is deleted', () => {
        makeComponent([cycleEvent]).removeCycle(0);
        expect(notify).toHaveBeenCalledWith(expect.stringContaining('cycle conditions'), 'warning');
    });

    it("doesn't warn when no event uses a cycle condition", () => {
        const component = makeComponent([plainEvent]);
        component.reorderSortable(0, 1);
        component.removeCycle(0);
        expect(notify).not.toHaveBeenCalled();
    });

    it('has a change order toggle, stable row keys and placeholder labels', () => {
        const blade = readFileSync(resolve(__dirname, '../../views/components/cycles-collapsible.blade.php'), 'utf-8');
        expect(blade).toContain('@click="reordering = true"');
        expect(blade).toContain(':key="cycle._id ?? index"');
        expect(blade).toContain('item-key="cycle._id"');
        // Blade would treat a literal {{ as its own syntax, so it's written as entities.
        expect(blade).toContain('uses &lcub;&lcub;${index+1}&rcub;&rcub;');
    });
});

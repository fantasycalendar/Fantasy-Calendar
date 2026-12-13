import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import monthsCollapsible from '../calendar/months_collapsible.js';
import weekdaysCollapsible from '../calendar/weekdays_collapsible.js';

/**
 * A calendar needs at least one month and one weekday, so the last of either
 * can't be deleted. Deleting a weekday keeps the calendar's first day on the
 * same weekday where it can.
 */
const views = resolve(__dirname, '../../views/components');
const blade = (name) => readFileSync(resolve(views, `${name}.blade.php`), 'utf-8');

describe('deleting months', () => {
    it('refuses to delete the last month', () => {
        const component = monthsCollapsible();
        component.months = [{ name: 'Only', length: 30 }];

        component.removeMonth(0);

        expect(component.months).toHaveLength(1);
    });

    it('still deletes a month when there are others', () => {
        const component = monthsCollapsible();
        component.months = [{ name: 'One' }, { name: 'Two' }];

        component.removeMonth(0);

        expect(component.months.map(month => month.name)).toEqual(['Two']);
    });

    it('disables the delete button on the last month, saying why', () => {
        expect(blade('months-collapsible')).toContain('delete-disabled-when="months.length <= 1"');
        expect(blade('months-collapsible')).toContain("delete-disabled-reason=\"You can't delete the last month\"");

        const item = blade('sortable-item');
        expect(item).toContain(':disabled="{{ $deleteDisabledWhen }}"');
        expect(item).toContain('@js($deleteDisabledReason)');
    });
});

describe('deleting weekdays', () => {
    function makeComponent(weekdays, first_day) {
        const component = weekdaysCollapsible();
        component.weekdays = weekdays;
        component.first_day = first_day;
        return component;
    }

    const week = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    it('refuses to delete the last weekday', () => {
        const component = makeComponent(['Only'], 1);

        component.removeWeekday(0);

        expect(component.weekdays).toEqual(['Only']);
    });

    it('keeps the first day on the same weekday when an earlier one is deleted', () => {
        const component = makeComponent([...week], 3); // Wed

        component.removeWeekday(0); // Mon

        expect(component.weekdays[component.first_day - 1]).toBe('Wed');
    });

    it('moves the first day to the next weekday when the first day itself is deleted', () => {
        const component = makeComponent([...week], 3); // Wed

        component.removeWeekday(2); // Wed

        expect(component.weekdays[component.first_day - 1]).toBe('Thu');
    });

    it('wraps to the new last weekday when the deleted first day was last', () => {
        const component = makeComponent([...week], 7); // Sun

        component.removeWeekday(6); // Sun

        expect(component.first_day).toBe(6);
    });

    it('leaves the first day alone when a later weekday is deleted', () => {
        const component = makeComponent([...week], 3); // Wed

        component.removeWeekday(5); // Sat

        expect(component.first_day).toBe(3);
    });

    it('disables the delete button on the last weekday, saying why', () => {
        const markup = blade('weekdays-collapsible');
        expect(markup).toContain(':disabled="weekdays.length <= 1"');
        expect(markup).toContain("You can\\'t delete the last weekday");
    });
});

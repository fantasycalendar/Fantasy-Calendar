import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import calendarNameInput from '../calendar/calendar_name_input.js';

/**
 * The edit page's calendar name input refuses an empty name: it reports an
 * error (which blocks saving) and keeps the last good name in the calendar.
 */
function makeInput(name) {
    const input = calendarNameInput(name);
    input.$dispatch = vi.fn();
    return input;
}

const dispatched = (input, event) => input.$dispatch.mock.calls.filter(([name]) => name === event);

describe('calendar name input', () => {
    it('passes a real name on to the calendar', () => {
        const input = makeInput('Old');
        input.name = 'New';

        input.change();

        expect(dispatched(input, 'calendar-updating')[0][1]).toEqual({ calendar: { calendar_name: 'New' } });
        expect(dispatched(input, 'calendar-validation-succeeded')[0][1]).toEqual({ key: 'CalendarName' });
    });

    it('reports an empty name instead of using it', () => {
        const input = makeInput('Old');
        input.name = '   ';

        input.change();

        expect(dispatched(input, 'calendar-updating')).toHaveLength(0);
        expect(dispatched(input, 'calendar-validation-failed')[0][1]).toEqual({
            key: 'CalendarName',
            errors: ['The calendar name cannot be empty.'],
        });
    });

    it('is used by the edit page', () => {
        const blade = readFileSync(resolve(__dirname, '../../views/inputs/sidebar/edit.blade.php'), 'utf-8');
        expect(blade).toContain('x-data="CalendarNameInput(@js($calendar->name))"');
    });
});

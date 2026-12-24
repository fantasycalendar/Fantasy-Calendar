import { describe, it, expect } from 'vitest';
import weekdaysCollapsible from '../calendar/weekdays_collapsible.js';

/**
 * Change handlers are re-bound to the Alpine proxy when the watcher runs, so
 * their writes are reactive. A handler pre-bound to the raw instance ignores
 * that re-bind and writes past the proxy.
 */
describe('weekdays change handler', () => {
    it('runs against whatever it is re-bound to', () => {
        const component = weekdaysCollapsible();
        const proxy = { new_weekday_name: 'Draft', deleting: 2 };

        component.changeHandlers.weekdays.bind(proxy)();

        expect(proxy).toEqual({ new_weekday_name: '', deleting: -1 });
    });
});

// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';

vi.mock('../calendar/calendar_manager.js', () => ({ bind_calendar_events: vi.fn() }));
vi.mock('sweetalert2', () => ({ default: {} }));

const { default: createPageFactory } = await import('../calendar/calendar_create_page.js');

/**
 * The create page's steps (name, a weekday, a month) are re-checked on every
 * change, so undoing one after finishing disables "Create Calendar" again.
 */
function makePage({ name = 'My calendar', weekdays = ['Mon'], months = [{ name: 'Jan' }] } = {}) {
    const page = createPageFactory({});
    page.$store = {
        calendar: {
            calendar_name: name,
            static_data: { year_data: { global_week: weekdays, timespans: months } },
        },
    };
    page.$dispatch = vi.fn();
    return page;
}

const lastStep = (page) => page.$dispatch.mock.calls.filter(([name]) => name === 'calendar-step-changed').at(-1)[1];

describe('create page steps', () => {
    it('is done when the calendar has a name, a weekday and a month', () => {
        const page = makePage();
        page.evaluate_current_step();
        expect(lastStep(page).done).toBe(true);
    });

    it('goes back to the name step when the name is cleared after finishing', () => {
        const page = makePage();
        page.evaluate_current_step();

        page.$store.calendar.calendar_name = '';
        page.evaluate_current_step();

        expect(lastStep(page)).toMatchObject({ step: 1 });
        expect(lastStep(page).done).toBeFalsy();
    });

    it('treats a name of only spaces as no name', () => {
        const page = makePage({ name: '   ' });
        page.evaluate_current_step();
        expect(lastStep(page)).toMatchObject({ step: 1 });
    });

    it('goes back to the weekday step when the last weekday is removed', () => {
        const page = makePage();
        page.evaluate_current_step();

        page.$store.calendar.static_data.year_data.global_week = [];
        page.evaluate_current_step();

        expect(lastStep(page)).toMatchObject({ step: 2 });
        expect(lastStep(page).done).toBeFalsy();
    });

    it('goes back to the month step when the last month is removed', () => {
        const page = makePage();
        page.evaluate_current_step();

        page.$store.calendar.static_data.year_data.timespans = [];
        page.evaluate_current_step();

        expect(lastStep(page)).toMatchObject({ step: 3 });
        expect(lastStep(page).done).toBeFalsy();
    });
});

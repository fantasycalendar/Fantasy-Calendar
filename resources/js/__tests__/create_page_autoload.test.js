// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../calendar/calendar_manager.js', () => ({ bind_calendar_events: vi.fn() }));

const { default: createPageFactory } = await import('../calendar/calendar_create_page.js');

/**
 * Resuming a draft only rebuilds the calendar once there's something to build
 * (weekdays and at least one month); otherwise the rebuild just errors.
 */
function resume(static_data) {
    localStorage.setItem('autosave', JSON.stringify({
        calendar_name: 'Draft', static_data, dynamic_data: {}, events: [], event_categories: [],
    }));
    window.calendar_structure = {};
    const page = Object.assign(createPageFactory({}), {
        $store: {
            calendar: {
                get is_calendar_valid() {
                    return this.static_data.year_data.global_week.length && this.static_data.year_data.timespans.length;
                },
            },
        },
        $dispatch: vi.fn(),
    });
    page.evaluate_current_step = vi.fn();
    page.autoload(false);
    return page.$dispatch.mock.calls.map(([name]) => name);
}

const draft = (timespans) => ({ year_data: { global_week: ['Mon'], timespans } });

describe('resuming a draft', () => {
    beforeEach(() => localStorage.clear());

    it('does not rebuild a calendar that has no months yet', () => {
        const dispatched = resume(draft([]));

        expect(dispatched).toContain('calendar-loaded');
        expect(dispatched).not.toContain('rebuild-calendar');
    });

    it('rebuilds a calendar that can be built', () => {
        expect(resume(draft([{ name: 'Jan', length: 30 }]))).toContain('rebuild-calendar');
    });
});

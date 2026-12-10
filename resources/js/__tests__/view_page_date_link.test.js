// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';

/**
 * "Copy link to date" links carry ?year=&month=&day=. Opening one must show
 * that date and stay there, not keep following the current date.
 */
vi.mock('../calendar/calendar_ajax_functions.js', () => ({
    update_dynamic: vi.fn(),
    get_dynamic_data: vi.fn(),
    check_last_change: vi.fn(),
}));
vi.mock('../calendar/calendar_manager.js', () => ({
    bind_calendar_events: vi.fn(),
    registerMousemoveCallback: vi.fn(),
}));
vi.mock('../calendar/page_functions.js', () => ({ valid_preview_date: () => true }));

const { default: viewPageFactory } = await import('../calendar/calendar_view_page.js');

describe('view page date links', () => {
    it('selects the linked date and stops following the current date', () => {
        window.history.pushState({}, '', '/calendars/abc?year=2020&month=2&day=5');

        const page = viewPageFactory({});
        page.$store = { calendar: { set_selected_date: vi.fn(), perms: { player_at_least: () => false } } };
        page.$nextTick = (callback) => callback();

        page.evaluate_queryString();

        expect(page.$store.calendar.set_selected_date).toHaveBeenCalledWith({ year: 2020, month: 2, day: 5, follow: false });
    });
});

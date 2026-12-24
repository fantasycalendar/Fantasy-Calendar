// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

/**
 * The view page polls for date changes on every calendar (the owner advancing
 * the date, real-time advancement), not just on calendars linked to a parent.
 */
const ajax = vi.hoisted(() => ({
    update_dynamic: vi.fn(),
    get_dynamic_data: vi.fn(),
    check_last_change: vi.fn(),
}));
vi.mock('../calendar/calendar_ajax_functions.js', () => ajax);
const manager = vi.hoisted(() => ({
    bind_calendar_events: vi.fn(),
    registerMousemoveCallback: vi.fn(),
}));
vi.mock('../calendar/calendar_manager.js', () => manager);

const { default: viewPageFactory } = await import('../calendar/calendar_view_page.js');

function makePage(has_parent) {
    const page = viewPageFactory({
        dynamic_data: { year: 2026, timespan: 0, day: 1 },
        static_data: {},
        has_parent,
    });
    page.$store = {
        calendar: {
            initialize: vi.fn(),
            setup: vi.fn(),
            rebuild_calendar: vi.fn(),
            dynamic_data: { year: 2026, timespan: 0, day: 1 },
            has_parent,
        },
    };
    page.$dispatch = vi.fn();
    page.$nextTick = vi.fn();
    page.evaluate_queryString = vi.fn();
    return page;
}

describe('view page polling', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        manager.registerMousemoveCallback.mockClear();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it.each([false, true])('starts polling when has_parent is %s', (has_parent) => {
        const page = makePage(has_parent);

        page.init();

        expect(vi.getTimerCount()).toBe(1);
        expect(manager.registerMousemoveCallback).toHaveBeenCalledWith('view_update', expect.any(Function));
    });
});

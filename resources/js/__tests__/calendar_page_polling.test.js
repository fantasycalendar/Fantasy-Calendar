// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

/**
 * Child calendars poll for date changes from their parent. check_dates() runs
 * from the timer, on window focus and on mouse move; only one polling loop may
 * be running at a time, however often it's triggered.
 */
const ajax = vi.hoisted(() => ({
    update_dynamic: vi.fn(),
    get_dynamic_data: vi.fn(),
    check_last_change: vi.fn(),
}));

vi.mock('../calendar/calendar_ajax_functions.js', () => ajax);
vi.mock('../calendar/calendar_manager.js', () => ({
    bind_calendar_events: vi.fn(),
    registerMousemoveCallback: vi.fn(),
}));

const { default: viewPageFactory } = await import('../calendar/calendar_view_page.js');
const { default: editPageFactory } = await import('../calendar/calendar_edit_page.js');

const flush = async () => {
    for (let i = 0; i < 10; i++) {
        await Promise.resolve();
    }
};

function makePage(factory) {
    const page = factory({});
    page.$store = {
        calendar: {
            hash: 'abc',
            last_dynamic_change: new Date('2026-01-01T00:00:00Z'),
            advancement: { advancement_enabled: false },
        },
    };
    page.$dispatch = vi.fn();
    page.last_mouse_move = Date.now();
    return page;
}

describe.each([
    ['view page', viewPageFactory],
    ['edit page', editPageFactory],
])('%s polling', (_name, factory) => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(document, 'hasFocus').mockReturnValue(true);
        ajax.check_last_change.mockReset();
        ajax.check_last_change.mockResolvedValue({
            data: { last_dynamic_change: '2026-01-01T00:00:00Z' },
        });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('keeps a single polling loop when check_dates is triggered repeatedly', async () => {
        const page = makePage(factory);

        page.check_dates();
        page.check_dates();
        page.check_dates();
        await flush();

        expect(vi.getTimerCount()).toBe(1);

        ajax.check_last_change.mockClear();
        await vi.advanceTimersByTimeAsync(5000);

        expect(ajax.check_last_change).toHaveBeenCalledTimes(1);
        expect(vi.getTimerCount()).toBe(1);
    });

    it('cancels the pending poll when triggered by focus', async () => {
        const page = makePage(factory);

        page.check_dates();
        await flush();
        expect(vi.getTimerCount()).toBe(1);

        page.check_dates();
        await flush();

        expect(vi.getTimerCount()).toBe(1);
    });
});

// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';

vi.mock('../calendar/calendar_manager.js', () => ({ bind_calendar_events: vi.fn() }));

const { default: createPageFactory } = await import('../calendar/calendar_create_page.js');

/**
 * The create page sets itself up once the other components on the page exist.
 * That must not depend on DOMContentLoaded still being ahead, which only holds
 * while Alpine happens to start before it.
 */
function makePage() {
    const ticks = [];
    const page = Object.assign(createPageFactory({ static_data: {}, dynamic_data: {} }), {
        $store: { calendar: { initialize: vi.fn() } },
        $dispatch: vi.fn(),
        $nextTick: (callback) => ticks.push(callback),
    });
    page.queryAutoload = vi.fn();
    page.autoload = vi.fn();
    page.evaluate_current_step = vi.fn();
    return { page, ticks };
}

describe('create page startup', () => {
    it('sets up after the current Alpine tick, without waiting for DOMContentLoaded', () => {
        expect(document.readyState).not.toBe('loading');
        const { page, ticks } = makePage();

        page.init();
        expect(page.queryAutoload).not.toHaveBeenCalled();

        ticks.forEach((tick) => tick());

        expect(page.queryAutoload).toHaveBeenCalledTimes(1);
        expect(page.evaluate_current_step).toHaveBeenCalledTimes(1);
    });

    it('resumes straight away when asked to', () => {
        window.history.replaceState({}, '', '/calendars/create?resume=1');
        const { page, ticks } = makePage();

        page.init();
        ticks.forEach((tick) => tick());

        expect(page.autoload).toHaveBeenCalledWith(false);
        expect(page.queryAutoload).not.toHaveBeenCalled();
        window.history.replaceState({}, '', '/');
    });
});

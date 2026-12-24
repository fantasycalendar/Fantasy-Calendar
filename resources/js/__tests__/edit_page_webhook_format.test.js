// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';

/**
 * The real-time advancement section shows the saved webhook format (Discord
 * or raw JSON), so the edit page has to load it into the store.
 */
vi.mock('../calendar/calendar_ajax_functions.js', () => ({
    get_dynamic_data: vi.fn(),
    check_last_change: vi.fn(),
}));
vi.mock('../calendar/calendar_manager.js', () => ({
    bind_calendar_events: vi.fn(),
    registerMousemoveCallback: vi.fn(),
}));

const { default: editPageFactory } = await import('../calendar/calendar_edit_page.js');

describe('edit page advancement data', () => {
    it('loads the webhook format', () => {
        const page = editPageFactory({
            dynamic_data: { year: 2026, timespan: 0, day: 1 },
            advancement_webhook_format: 'raw_json',
        });
        const initialize = vi.fn();
        page.$store = { calendar: { initialize, setup: vi.fn(), rebuild_calendar: vi.fn(), has_parent: false } };
        page.$dispatch = vi.fn();
        page.$nextTick = vi.fn();

        page.init();

        expect(initialize.mock.calls[0][0].advancement.advancement_webhook_format).toBe('raw_json');
    });
});

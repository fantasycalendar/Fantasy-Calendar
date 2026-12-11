// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import Alpine from 'alpinejs';

const axios = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('axios', () => ({ default: axios }));
const notify = vi.hoisted(() => vi.fn());
vi.mock('../calendar/page_functions', () => ({ notify }));

const { update_all, SaveCancelled } = await import('../calendar/calendar_ajax_functions.js');
const { default: saveButtonFactory } = await import('../calendar/save_button.js');

/**
 * Declining "The calendar was updated before you saved..." must leave the
 * edits unsaved, not report a successful save.
 */
function setUpStore() {
    Alpine.store('calendar', {
        hash: 'abc',
        calendar_name: 'Test',
        static_data: { year_data: { timespans: [{ name: 'January', length: 31 }] } },
        dynamic_data: { year: 1, timespan: 0, day: 1 },
        events: [],
        event_categories: [],
        advancement: {},
        last_static_change: new Date('2026-01-01T00:00:00Z'),
        last_dynamic_change: new Date('2026-01-01T00:00:00Z'),
        base_url: (url) => url,
        api_url: (url) => url,
    });
    return Alpine.store('calendar');
}

function someoneElseSaved() {
    axios.post.mockImplementation((url) => Promise.resolve({
        data: url.includes('last_changed')
            ? { last_static_change: '2026-06-01T00:00:00Z' }
            : { last_static_change: '2026-06-02T00:00:00Z', last_dynamic_change: '2026-06-02T00:00:00Z' },
    }));
}

describe('update_all', () => {
    beforeEach(() => {
        axios.post.mockReset();
        setUpStore();
        someoneElseSaved();
    });

    it('rejects with SaveCancelled when overriding the newer save is declined', async () => {
        window.confirm = vi.fn(() => false);

        await expect(update_all()).rejects.toBeInstanceOf(SaveCancelled);
        expect(axios.post).toHaveBeenCalledTimes(1);
    });

    it('saves when overriding is confirmed', async () => {
        window.confirm = vi.fn(() => true);

        await update_all();

        expect(axios.post).toHaveBeenCalledTimes(2);
    });
});

describe('save button after a declined override', () => {
    beforeEach(() => {
        axios.post.mockReset();
        notify.mockReset();
        someoneElseSaved();
        window.confirm = vi.fn(() => false);
    });

    it('keeps the changes unsaved and reports nothing', async () => {
        const store = setUpStore();
        const button = saveButtonFactory();
        button.$store = { calendar: store };
        button.calendarLoaded({ detail: JSON.parse(JSON.stringify(store)) });

        store.static_data.year_data.timespans[0].length = 30;
        button.calendarUpdated();
        const snapshot = structuredClone(button.prev_calendar_data);

        await button.save();
        await new Promise(resolve => setTimeout(resolve));

        expect(button.has_changes).toBe(true);
        expect(button.save_status).toBe('');
        expect(button.prev_calendar_data).toEqual(snapshot);
        expect(notify).not.toHaveBeenCalled();
    });
});

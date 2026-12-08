// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';

const ajax = vi.hoisted(() => ({
    _update_dynamic: vi.fn(() => Promise.resolve()),
    update_all: vi.fn(() => Promise.resolve()),
    update_dynamic: vi.fn(() => Promise.resolve()),
    update_name: vi.fn(() => Promise.resolve()),
    SaveCancelled: class SaveCancelled extends Error {},
}));
vi.mock('../calendar/calendar_ajax_functions.js', () => ajax);
vi.mock('../calendar/page_functions', () => ({ notify: vi.fn() }));

const { default: saveButtonFactory } = await import('../calendar/save_button.js');

/**
 * The editor sections stamp a synthetic `_id` onto static_data list items
 * after the save button has taken its snapshot. Calendars saved before those
 * ids existed must not then look changed.
 */
function savedCalendar() {
    return {
        hash: 'abc',
        calendar_name: 'Test',
        static_data: {
            year_data: { timespans: [{ name: 'January', length: 31 }] },
            seasons: { data: [{ name: 'Winter' }], locations: [] },
        },
        dynamic_data: { year: 1, timespan: 0, day: 1 },
        events: [],
        event_categories: [],
        advancement: {},
    };
}

function makeButton(store) {
    const button = saveButtonFactory();
    button.$store = { calendar: store };
    button.calendarLoaded({ detail: structuredClone(store) });
    return button;
}

function stampIds(store) {
    store.static_data.year_data.timespans[0]._id = 'row-1';
    store.static_data.seasons.data[0]._id = 'row-2';
}

describe('save button change detection', () => {
    it('ignores synthetic ids added after loading', () => {
        const store = savedCalendar();
        const button = makeButton(store);

        stampIds(store);
        button.calendarUpdated();

        expect(button.has_changes).toBe(false);
    });

    it('still notices real changes', () => {
        const store = savedCalendar();
        const button = makeButton(store);

        stampIds(store);
        store.static_data.year_data.timespans[0].length = 30;
        button.calendarUpdated();

        expect(button.has_changes).toBe(true);
    });

    it('saves only the date when that is all that changed', async () => {
        const store = savedCalendar();
        const button = makeButton(store);

        stampIds(store);
        store.dynamic_data.day = 2;
        button.calendarUpdated();
        await button.save();

        expect(ajax._update_dynamic).toHaveBeenCalled();
        expect(ajax.update_all).not.toHaveBeenCalled();
    });
});

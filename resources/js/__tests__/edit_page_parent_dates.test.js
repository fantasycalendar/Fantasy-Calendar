// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

/**
 * A child calendar's date is driven by its parent. When the edit page's poll
 * picks up a newer date it must actually apply it, and treat it as already
 * saved, so it neither looks like an unsaved change nor gets overwritten by
 * the old date on the next save.
 */
const ajax = vi.hoisted(() => ({
    update_dynamic: vi.fn(),
    get_dynamic_data: vi.fn(),
    check_last_change: vi.fn(),
    _update_dynamic: vi.fn(),
    update_all: vi.fn(),
    update_name: vi.fn(),
    SaveCancelled: class SaveCancelled extends Error {},
}));
vi.mock('../calendar/calendar_ajax_functions.js', () => ajax);
vi.mock('../calendar/calendar_manager.js', () => ({
    bind_calendar_events: vi.fn(),
    registerMousemoveCallback: vi.fn(),
}));
vi.mock('../calendar/page_functions', () => ({ notify: vi.fn() }));

const { default: editPageFactory } = await import('../calendar/calendar_edit_page.js');
const { default: saveButtonFactory } = await import('../calendar/save_button.js');
const { default: Calendar } = await import('../calendar.js');

const gregorian = JSON.parse(readFileSync(
    resolve(__dirname, '../../../database/seeders/presets/gregorian.json'),
    'utf-8',
));

const flush = async () => {
    for (let i = 0; i < 10; i++) {
        await Promise.resolve();
    }
};

function makeStore() {
    const calendar = new Calendar();
    calendar.static_data = structuredClone(gregorian.static_data);
    calendar.dynamic_data = { year: 2026, timespan: 0, day: 10, hour: 0, minute: 0 };
    calendar.preview_date = { year: 2026, timespan: 0, day: 10, follow: true };
    calendar.events = [];
    calendar._event_categories = [];
    calendar.perms = { player_at_least: () => true };
    calendar.dispatch = vi.fn();
    calendar.rebuild_calendar = vi.fn();
    calendar.update_epochs = vi.fn();
    calendar.update({});
    return calendar;
}

describe('Calendar.apply_server_dynamic_data', () => {
    it('applies pending edits first, then the server date', () => {
        const store = makeStore();

        store.debounceUpdate({ 'static_data.settings': { hide_moons: true } });
        store.apply_server_dynamic_data({ year: 2026, timespan: 2, day: 5, hour: 0, minute: 0 });

        expect(store.static_data.settings.hide_moons).toBe(true);
        expect(store.dynamic_data).toMatchObject({ year: 2026, timespan: 2, day: 5 });
    });
});

describe('save button after a parent-driven date change', () => {
    function makeButton(store) {
        const button = saveButtonFactory();
        button.$store = { calendar: store };
        button.calendarLoaded({ detail: store });
        return button;
    }

    it('does not count the synced date as an unsaved change', () => {
        const store = makeStore();
        const button = makeButton(store);

        store.apply_server_dynamic_data({ year: 2026, timespan: 2, day: 5, hour: 0, minute: 0 });
        button.calendarUpdated();
        button.dynamicDataSynced();

        expect(button.has_changes).toBe(false);
    });

    it('still counts other unsaved edits', () => {
        const store = makeStore();
        const button = makeButton(store);

        store.static_data.year_data.timespans[0].length = 30;
        store.apply_server_dynamic_data({ year: 2026, timespan: 2, day: 5, hour: 0, minute: 0 });
        button.dynamicDataSynced();

        expect(button.has_changes).toBe(true);
    });

    it('listens for the sync on the window', () => {
        const blade = readFileSync(resolve(__dirname, '../../views/components/save-button.blade.php'), 'utf-8');
        expect(blade).toContain('@dynamic-data-synced.window="dynamicDataSynced"');
    });
});

describe('edit page polling', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(document, 'hasFocus').mockReturnValue(true);
        ajax.check_last_change.mockReset().mockResolvedValue({
            data: { last_dynamic_change: '2026-06-01T00:00:00Z' },
        });
        ajax.get_dynamic_data.mockReset().mockResolvedValue({
            data: { dynamic_data: { year: 2026, timespan: 2, day: 5 } },
        });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('applies a newer parent-driven date to the store and reports it as synced', async () => {
        const page = editPageFactory({});
        page.$store = {
            calendar: {
                hash: 'abc',
                last_dynamic_change: new Date('2026-01-01T00:00:00Z'),
                advancement: { advancement_enabled: false },
                apply_server_dynamic_data: vi.fn(),
            },
        };
        page.$dispatch = vi.fn();
        page.last_mouse_move = Date.now();

        page.check_dates();
        await flush();

        expect(page.$store.calendar.apply_server_dynamic_data).toHaveBeenCalledWith({ year: 2026, timespan: 2, day: 5 });
        expect(page.$dispatch).toHaveBeenCalledWith('dynamic-data-synced');
    });
});

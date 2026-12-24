// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

vi.mock('../calendar/page_functions.js', () => ({ copy_link: vi.fn(), valid_preview_date: vi.fn() }));
vi.mock('../calendar/calendar_ajax_functions.js', () => ({ submit_hide_show_event: vi.fn() }));
vi.mock('sweetalert2', () => ({ default: {} }));

const { dayDataRows, default: dayDataPanel } = await import('../calendar/day_data_panel.js');
const { default: contextMenu } = await import('../context-menu.js');

/**
 * Co-owners can open a day's computed data from the context menu (handy when
 * writing event conditions). Values are rendered as text.
 */
const static_data = {
    eras: [{ name: 'Age of <b>Bold</b>' }],
    moons: [{ name: 'Luna', granularity: 8 }],
    cycles: { data: [{ names: ['Rat', 'Ox'] }] },
};

const epoch_data = {
    year: 2026,
    timespan_index: 0,
    timespan_name: 'January',
    epoch: 739617,
    day: 2,
    week_day_name: 'Friday',
    intercalary: false,
    era: 0,
    moon_phase: [0],
    moon_phase_num_month: [1],
    cycle: [1],
    season: { season_name: 'Winter', season_index: 0, season_perc: 51, season_day: 12 },
    weather: { temperature: 3 },
};

const row = (rows, label) => rows.find(r => r.label === label)?.lines;

describe('dayDataRows', () => {
    const rows = dayDataRows(epoch_data, static_data);

    it('lists plain values', () => {
        expect(row(rows, 'Year:')).toEqual(['2026']);
        expect(row(rows, 'Month name:')).toEqual(['January']);
        expect(row(rows, 'Is intercalary:')).toEqual(['false']);
    });

    it('names the era, moons and cycles', () => {
        expect(row(rows, 'Era:')).toEqual(['Age of <b>Bold</b>']);
        expect(row(rows, 'Moon phase:')).toEqual(['Luna: New Moon']);
        expect(row(rows, 'Moon phase month count:')).toEqual(['Luna: 1']);
        expect(row(rows, 'Current cycle(s):')).toEqual(['Ox']);
    });

    it('includes the season', () => {
        expect(row(rows, 'Season name:')).toEqual(['Winter']);
        expect(row(rows, 'Season percentage:')).toEqual(['51']);
        expect(row(rows, 'Season day:')).toEqual(['12']);
    });

    it('leaves out missing values and weather', () => {
        expect(row(rows, 'Leap day index:')).toBeUndefined();
        expect(rows.some(r => r.label.toLowerCase().includes('weather'))).toBe(false);
    });

    it('skips the era when there is none', () => {
        expect(row(dayDataRows({ ...epoch_data, era: -1 }, static_data), 'Era:')).toBeUndefined();
    });
});

describe('DayDataPanel', () => {
    it('opens at the click with the day\'s rows, and closes', () => {
        const panel = dayDataPanel();
        panel.$store = { calendar: { static_data } };

        panel.show({ detail: { epoch_data, x: 120, y: 80 } });

        expect(panel.open).toBe(true);
        expect([panel.x, panel.y]).toEqual([120, 80]);
        expect(row(panel.rows, 'Year:')).toEqual(['2026']);

        panel.close();
        expect(panel.open).toBe(false);
    });

    it('renders values as text only', () => {
        const blade = readFileSync(resolve(__dirname, '../../views/layouts/day_data_tooltip.blade.php'), 'utf-8');
        expect(blade).toContain('x-data="DayDataPanel"');
        expect(blade).toContain('x-text="line"');
        expect(blade).not.toMatch(/x-html|innerHTML/);
    });

    it('replaces the old day data layout', () => {
        expect(existsSync(resolve(__dirname, '../calendar/calendar_day_data_layout.js'))).toBe(false);
    });
});

describe('context menu', () => {
    function itemsFor(role) {
        const menu = contextMenu();
        const day = { epoch: epoch_data.epoch };
        menu.$store = {
            calendar: {
                perms: { player_at_least: (level) => role === 'co-owner' && level === 'co-owner' },
                evaluated_static_data: { epoch_data: { [day.epoch]: epoch_data } },
                dynamic_data: { epoch: 0 },
                static_data: { settings: {} },
            },
        };
        menu.$dispatch = vi.fn();
        const event = { detail: { day, click: { clientX: 10, clientY: 20 } } };
        menu.activate = vi.fn();
        menu.activate_for_date(event);
        return { menu, item: event.detail.items.find(i => i.name === 'View advanced day info') };
    }

    it('offers advanced day info to co-owners, opening the panel at the click', () => {
        const { menu, item } = itemsFor('co-owner');

        expect(item.visible()).toBe(true);
        item.callback();

        expect(menu.$dispatch).toHaveBeenCalledWith('day-data-open', { epoch_data, x: 10, y: 20 });
    });

    it('hides it from everyone else', () => {
        expect(itemsFor('player').item.visible()).toBe(false);
    });

    it("doesn't open the date menu at all on filler days, which have no data", () => {
        const menu = contextMenu();
        menu.$store = { calendar: { evaluated_static_data: { epoch_data: {} } } };
        menu.activate = vi.fn();
        menu.items = [{ name: 'Left open from before' }];
        const event = { detail: { day: { epoch: undefined, type: 'overflow' }, click: { clientX: 1, clientY: 1 } } };

        menu.activate_for_date(event);

        expect(menu.activate).not.toHaveBeenCalled();
        expect(event.detail.items).toBeUndefined();
        expect(menu.items).toEqual([]);
    });

    it('ignores an open request without day data', () => {
        const panel = dayDataPanel();
        panel.$store = { calendar: { static_data } };

        expect(() => panel.show({ detail: { epoch_data: undefined, x: 1, y: 1 } })).not.toThrow();
        expect(panel.open).toBe(false);
    });
});

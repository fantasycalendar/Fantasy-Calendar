// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const swal = vi.hoisted(() => ({}));
vi.mock('sweetalert2', () => ({ default: swal }));
const axios = vi.hoisted(() => ({}));
vi.mock('axios', () => ({ default: axios }));

const { default: calendarPresetsFactory } = await import('../calendar-presets.js');

/**
 * Presets and imported JSON are whole calendars, so they must replace the
 * current one rather than be merged into it.
 */
const gregorian = JSON.parse(readFileSync(
    resolve(__dirname, '../../../database/seeders/presets/gregorian.json'),
    'utf-8',
));

function makeComponent() {
    const component = calendarPresetsFactory();
    component.$dispatch = vi.fn();
    component.$store = { calendar: { static_data: structuredClone(gregorian.static_data) } };
    return component;
}

describe('CalendarPresets', () => {
    beforeEach(() => {
        swal.fire = vi.fn();
    });

    it('replaces the calendar when applying a preset', () => {
        const component = makeComponent();

        component.apply_preset({
            name: 'Some Preset',
            static_data: structuredClone(gregorian.static_data),
            dynamic_data: structuredClone(gregorian.dynamic_data),
            events: [],
            categories: [],
        });

        const [name, detail] = component.$dispatch.mock.calls[0];
        expect(name).toBe('calendar-updating');
        expect(detail.replace).toBe(true);
        expect(detail.calendar['static_data.year_data']).toBeDefined();
    });

    it('replaces the calendar with a random one, without touching the current calendar', async () => {
        const component = makeComponent();
        const before = structuredClone(component.$store.calendar.static_data);
        swal.fire.mockResolvedValue({ value: true });

        component.fetch_preset(-1, 'Random Calendar');
        await vi.waitFor(() => expect(component.$dispatch).toHaveBeenCalled());

        const [name, detail] = component.$dispatch.mock.calls[0];
        expect(name).toBe('calendar-updating');
        expect(detail.replace).toBe(true);
        expect(detail.calendar.calendar_name).toBe('Random Calendar');
        expect(detail.calendar['static_data.year_data'].timespans.length).toBeGreaterThanOrEqual(6);
        expect(component.$store.calendar.static_data).toEqual(before);
    });

    it('builds the random calendar from a blank one, not the current calendar', async () => {
        const component = makeComponent();
        const store_data = component.$store.calendar.static_data;
        store_data.eras = [{ name: 'Anno Domini', settings: { event_category_id: 609 }, date: { year: 1, timespan: 0, day: 1 } }];
        store_data.seasons.global_settings.color_enabled = true;
        store_data.seasons.global_settings.enable_weather = true;
        store_data.seasons.locations = [{ name: 'Somewhere', seasons: [] }];
        swal.fire.mockResolvedValue({ value: true });

        component.fetch_preset(-1, 'Random Calendar');
        await vi.waitFor(() => expect(component.$dispatch).toHaveBeenCalled());

        const calendar = component.$dispatch.mock.calls[0][1].calendar;
        expect(calendar['static_data.eras']).toEqual([]);
        expect(calendar['static_data.seasons'].locations).toEqual([]);
        expect(calendar['static_data.seasons'].global_settings.color_enabled).toBeFalsy();
        expect(calendar['static_data.seasons'].global_settings.enable_weather).toBe(false);
    });

    it('replaces the calendar when importing JSON', async () => {
        const component = makeComponent();
        const json = JSON.stringify({
            name: 'Imported',
            static_data: gregorian.static_data,
            dynamic_data: gregorian.dynamic_data,
            events: [],
            categories: [],
        });
        // An import error re-opens the prompt, so only answer it once.
        swal.fire
            .mockResolvedValueOnce({ value: json })
            .mockResolvedValue({ dismiss: 'cancel' });

        component.fetch_preset(0, 'Load custom JSON');
        await vi.waitFor(() => expect(swal.fire).toHaveBeenCalled());
        await new Promise(resolve => setTimeout(resolve));

        expect(swal.fire.mock.calls.find(([options]) => options.title === 'Error!')?.[0].text).toBeUndefined();

        const [name, detail] = component.$dispatch.mock.calls[0];
        expect(name).toBe('calendar-updating');
        expect(detail.replace).toBe(true);
        expect(detail.calendar.calendar_name).toBe('Imported');
    });
});

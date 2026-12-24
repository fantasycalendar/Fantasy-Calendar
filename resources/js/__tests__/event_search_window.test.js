import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { calendar_data_generator, event_evaluator } from '../calendar/calendar_workers';
import { convert_year, evaluate_calendar_start } from '../calendar/calendar_functions';

/**
 * The event evaluator scans from start_epoch - search_distance - 1 (as master
 * does). Limited-repeat events are evaluated by scanning forward — the first
 * match suppresses the next n-1 days — so the scan's start decides which days
 * they land on. Changing it shifts existing calendars' events.
 */
const presets = resolve(__dirname, '../../../database/seeders/presets');
const gregorian = JSON.parse(readFileSync(resolve(presets, 'gregorian.json'), 'utf-8'));
const static_data = gregorian.static_data;

const eventData = (overrides) => ({
    has_duration: false,
    duration: 1,
    show_first_last: false,
    limited_repeat: false,
    limited_repeat_num: 1,
    connected_events: [],
    date: [],
    search_distance: 0,
    ...overrides,
});

const everyDay = [['Weekday', '0', ['Monday']], ['||'], ['Weekday', '1', ['Monday']]];

async function occurrences(event, year) {
    const events = [event];
    Object.assign(calendar_data_generator, {
        static_data: structuredClone(static_data),
        dynamic_data: structuredClone(gregorian.dynamic_data),
        owner: true,
        events: structuredClone(events),
        event_categories: [],
    });

    const start = convert_year(static_data, year);
    const calendar = await calendar_data_generator.run_future(start, start + 1, false);
    const result = event_evaluator.init(
        structuredClone(static_data), structuredClone(gregorian.dynamic_data), structuredClone(events), [],
        calendar.epoch_data, 0, calendar.start_epoch, calendar.end_epoch, true, false,
    );

    return (result.valid[0] ?? [])
        .filter((epoch) => epoch >= calendar.start_epoch && epoch <= calendar.end_epoch)
        .sort((a, b) => a - b)
        .map((epoch) => [calendar.epoch_data[epoch].timespan_index, calendar.epoch_data[epoch].day]);
}

const epochOf = (year, month, day) => evaluate_calendar_start(static_data, convert_year(static_data, year), month, day).epoch;

describe('event search window', () => {
    it('places limited-repeat events on the same days as master', async () => {
        const event = { name: 'Every 3rd day', data: eventData({ conditions: everyDay, limited_repeat: true, limited_repeat_num: 3, search_distance: 3 }) };

        const days = await occurrences(event, 2026);

        expect(days.slice(0, 4)).toEqual([[0, 3], [0, 6], [0, 9], [0, 12]]);
        expect(days).toHaveLength(121);
    });

    it('shows a duration event that started before the range on the days it covers', async () => {
        // Starts 3 days before 1 Jan 2026 and lasts 5 days.
        const start = epochOf(2025, 11, 29);
        const event = { name: 'Five days', data: eventData({ conditions: [['Epoch', '0', [String(start)]]], has_duration: true, duration: 5, search_distance: 5 }) };

        expect(await occurrences(event, 2026)).toEqual([[0, 1], [0, 2]]);
    });

    it('does not show a duration event that ended just before the range', async () => {
        const start = epochOf(2025, 11, 27);
        const event = { name: 'Five days', data: eventData({ conditions: [['Epoch', '0', [String(start)]]], has_duration: true, duration: 5, search_distance: 5 }) };

        expect(await occurrences(event, 2026)).toEqual([]);
    });
});

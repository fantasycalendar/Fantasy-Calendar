import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { calendar_data_generator, event_evaluator } from '../calendar/calendar_workers';

/**
 * Rebuilding the calendar must not leave generator bookkeeping in the store
 * (which is reactive, and is saved as-is): padded event search distances,
 * season gradients/lengths/order. Era epochs are the deliberate exception —
 * the store needs them refreshed when the calendar's structure changes.
 */
const presets = resolve(__dirname, '../../../database/seeders/presets');
const gregorian = JSON.parse(readFileSync(resolve(presets, 'gregorian.json'), 'utf-8'));
const gregorianEvents = JSON.parse(readFileSync(resolve(presets, 'gregorian-events.json'), 'utf-8'));

globalThis.postMessage = () => {};

async function rebuild(static_data, events, year = 2026) {
    return calendar_data_generator.run({
        static_data,
        dynamic_data: { ...structuredClone(gregorian.dynamic_data), year },
        owner: true,
        events,
        event_categories: [],
    });
}

describe('calendar rebuild', () => {
    it('leaves the events it was given untouched', async () => {
        const events = structuredClone(gregorianEvents);

        await rebuild(structuredClone(gregorian.static_data), events);

        expect(events).toEqual(gregorianEvents);
    });

    it('leaves the seasons it was given untouched, with colors enabled', async () => {
        const static_data = structuredClone(gregorian.static_data);
        static_data.seasons.global_settings.color_enabled = true;
        static_data.seasons.data.forEach((season) => { season.color = ['#000000', '#ffffff']; });
        const before = structuredClone(static_data.seasons.data);

        await rebuild(static_data, []);

        expect(static_data.seasons.data).toEqual(before);
    });

    it('still refreshes era epochs in the store when the structure changes', async () => {
        const static_data = structuredClone(gregorian.static_data);
        const era = static_data.eras.find((era) => !era.settings.starting_era);
        era.date.year = 2001;
        await rebuild(static_data, []);
        const before = era.date.epoch;

        // Every January in years 1-2000 is now 10 days longer.
        static_data.year_data.timespans[0].length += 10;
        await rebuild(static_data, []);

        expect(era.date.epoch).toBe(before + 2000 * 10);
    });

    it('evaluates events exactly as before', async () => {
        const static_data = structuredClone(gregorian.static_data);
        const result = await rebuild(static_data, structuredClone(gregorianEvents));

        const evaluated = event_evaluator.init(
            static_data, gregorian.dynamic_data, result.events, [], result.epoch_data, undefined,
            result.year_data.start_epoch, result.year_data.end_epoch, true, false,
        );

        const dates = {};
        for (const [index, epochs] of Object.entries(evaluated.valid)) {
            dates[`2026 ${gregorianEvents[index].name}`] = [...epochs].sort((a, b) => a - b)
                .map((epoch) => result.epoch_data[epoch])
                .map((day) => `${day.year}-${day.timespan_index + 1}-${day.day}`);
        }
        expect(dates).toEqual(EXPECTED);
    });
});

const EXPECTED = {
    "2026 Work on This Calendar Started": [],
    "2026 Christmas": [
        "2026-12-25"
    ],
    "2026 Winter Solstice": [
        "2026-12-21"
    ],
    "2026 Summer Solstice": [
        "2026-6-21"
    ],
    "2026 Spring Equinox": [
        "2026-3-23"
    ],
    "2026 Autumnal Equinox": [
        "2026-9-21"
    ],
    "2026 Valentine&#39;s Day": [
        "2026-2-14"
    ],
    "2026 New Year&#39;s Day": [
        "2026-1-1"
    ],
    "2026 Halloween": [
        "2026-10-31"
    ],
    "2026 Paschal Full Moon": [
        "2026-4-2"
    ],
    "2026 Easter": [
        "2026-4-5"
    ],
    "2026 Easter Monday": [
        "2026-4-6"
    ],
    "2026 Good Friday": [
        "2026-4-3"
    ]
};

// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import Calendar from '../calendar.js';

/**
 * Section edits send partial objects that are merged into the store, but
 * loading a preset or importing JSON replaces the whole calendar. Merging a
 * preset into the previous calendar kept its extra months, seasons and
 * dynamic_data keys around.
 */
const gregorian = JSON.parse(readFileSync(
    resolve(__dirname, '../../../database/seeders/presets/gregorian.json'),
    'utf-8',
));

function makeCalendar() {
    const calendar = new Calendar();
    calendar.static_data = structuredClone(gregorian.static_data);
    calendar.dynamic_data = { ...structuredClone(gregorian.dynamic_data), leftover: 'from the old calendar' };
    calendar.preview_date = { ...structuredClone(gregorian.dynamic_data), follow: true };
    calendar.events = [];
    calendar._event_categories = [];
    calendar.perms = { player_at_least: () => true };
    calendar.dispatch = vi.fn();
    calendar.rebuild_calendar = vi.fn();
    calendar.update_epochs = vi.fn();
    return calendar;
}

function smallerCalendar() {
    const static_data = structuredClone(gregorian.static_data);
    static_data.year_data.timespans = static_data.year_data.timespans.slice(0, 3);
    static_data.year_data.leap_days = [];
    static_data.seasons.data = static_data.seasons.data.slice(0, 1);
    static_data.moons = [];

    return {
        static_data,
        dynamic_data: { year: 5, timespan: 0, day: 1, epoch: 0 },
    };
}

describe('Calendar.update replace mode', () => {
    let calendar;

    beforeEach(() => {
        calendar = makeCalendar();
    });

    it('replaces static_data sections instead of merging them', () => {
        const incoming = smallerCalendar();

        calendar.update({
            'static_data.year_data': incoming.static_data.year_data,
            'static_data.seasons': incoming.static_data.seasons,
            'static_data.moons': incoming.static_data.moons,
        }, { replace: true });

        expect(calendar.static_data.year_data.timespans.map(t => t.name)).toEqual(['January', 'February', 'March']);
        expect(calendar.static_data.year_data.leap_days).toEqual([]);
        expect(calendar.static_data.seasons.data).toHaveLength(1);
        expect(calendar.static_data.moons).toEqual([]);
    });

    it('replaces dynamic_data instead of keeping the old calendar\'s keys', () => {
        calendar.update({ dynamic_data: smallerCalendar().dynamic_data }, { replace: true });

        expect(calendar.dynamic_data).not.toHaveProperty('leftover');
    });

    it('still merges objects for ordinary updates', () => {
        calendar.update({ dynamic_data: { year: 5 } });

        expect(calendar.dynamic_data.leftover).toBe('from the old calendar');
    });

    it('applies pending debounced changes before replacing', () => {
        calendar.debounceUpdate({ 'static_data.settings': { hide_moons: true } });
        calendar.debounceUpdate({ 'static_data.year_data': smallerCalendar().static_data.year_data }, { replace: true });

        expect(calendar.static_data.settings.hide_moons).toBe(true);
        expect(calendar.static_data.year_data.timespans).toHaveLength(3);
    });
});

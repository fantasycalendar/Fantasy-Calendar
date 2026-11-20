import { describe, it, expect, vi } from 'vitest';
import seasonsCollapsible from '../calendar/seasons_collapsible.js';

/**
 * New seasons' colors step around the hue wheel from a per-calendar starting
 * hue, so different calendars don't all start from the same color.
 */
function loadedWithHash(hash) {
    const component = seasonsCollapsible();
    component.$store = { calendar: { hash } };
    component.migrateSeasonTypes = vi.fn();
    component.handleSeasonsChanged = vi.fn();
    component.loaded();
    return component;
}

describe('season color seed', () => {
    it('is derived from the calendar hash', () => {
        const hash = 'e8c009235f55fc135245e30ffacd457c';
        const expected = Array.from(hash).reduce((acc, char) => acc + char.charCodeAt(0), 0);

        expect(loadedWithHash(hash).colorSeed).toBe(expected);
    });

    it('differs between calendars', () => {
        expect(loadedWithHash('aaaa').colorSeed).not.toBe(loadedWithHash('bbbb').colorSeed);
    });

    it('stays the same across reloads of the same component', () => {
        const component = loadedWithHash('aaaa');
        const seed = component.colorSeed;

        component.$store.calendar.hash = 'bbbb';
        component.loaded();

        expect(component.colorSeed).toBe(seed);
    });
});

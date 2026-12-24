// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from 'vitest';
import Alpine from 'alpinejs';
import { get_category } from '../calendar/page_functions.js';

/**
 * Category ids come back from the database as numbers, but selects (e.g. an
 * era's event category) store them as strings, so lookups must match either.
 */
const holidays = { id: 5, name: 'Holidays' };
const festivals = { id: 12, name: 'Big Festivals' };

describe('get_category', () => {
    beforeEach(() => {
        Alpine.store('calendar', { event_categories: [holidays, festivals] });
    });

    it('finds a category by numeric id', () => {
        expect(get_category(5)).toEqual(holidays);
    });

    it('finds a category by an id stored as a string', () => {
        expect(get_category('12')).toEqual(festivals);
    });

    it('finds a category by its slug', () => {
        expect(get_category('big-festivals')).toEqual(festivals);
    });

    it('returns the no-category placeholder when nothing matches', () => {
        expect(get_category('99')).toEqual({ id: -1 });
    });
});

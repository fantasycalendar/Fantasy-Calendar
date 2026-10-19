// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import locationsCollapsibleFactory from '../calendar/locations_collapsible.js';

/**
 * Location rows are keyed for Alpine's x-for. Names are editable and new
 * locations all start as "New location", so the key must be a stable id that
 * every row has from the moment it's added.
 */
describe('location row keys', () => {
    it('gives each added location its own stable id', () => {
        const component = locationsCollapsibleFactory();

        component.addLocation();
        component.addLocation();

        const [first, second] = component.locations;
        expect(first._id).toBeTruthy();
        expect(second._id).toBeTruthy();
        expect(first._id).not.toBe(second._id);

        first.name = 'Renamed';
        expect(first._id).toBe(component.locations[0]._id);
    });

    it('gives a copied location its own id', () => {
        const component = locationsCollapsibleFactory();
        component.addLocation();
        component.using_custom_location = true;
        component.current_location = '0';

        component.copyCurrentLocation();

        expect(component.locations).toHaveLength(2);
        expect(component.locations[1]._id).toBeTruthy();
        expect(component.locations[1]._id).not.toBe(component.locations[0]._id);
    });

    it('never reuses an id saved with the calendar', () => {
        const component = locationsCollapsibleFactory();
        // Ids from an earlier session, as saved in static_data.
        component.locations = Array.from({ length: 30 }, (_, i) => ({ _id: `row${i + 1}`, name: `Saved ${i}` }));

        for (let i = 0; i < 30; i++) component.addLocation();

        const ids = component.locations.map(location => location._id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('keys the rows by that id, not the name', () => {
        const blade = readFileSync(
            resolve(__dirname, '../../views/components/locations-collapsible.blade.php'),
            'utf-8',
        );

        expect(blade).toContain('x-for="(location, index) in locations" :key="location._id"');
    });
});

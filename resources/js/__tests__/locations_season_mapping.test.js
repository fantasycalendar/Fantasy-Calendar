// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import locationsCollapsibleFactory from '../calendar/locations_collapsible.js';

/**
 * Each location holds one entry per season, in season order. When seasons are
 * deleted or reordered, every location's entries must follow their season
 * (matched by the season's stable `_id`), not just be trimmed or padded at the
 * end.
 */
const time = (hour) => ({ sunrise: { hour, minute: 0 }, sunset: { hour: hour + 12, minute: 0 } });
const season = (_id, hour = 6) => ({ _id, name: _id, time: time(hour) });
const locationSeason = (temp) => ({
    time: time(6),
    weather: { temp_low: temp, temp_high: temp + 10, precipitation: 0.5, precipitation_intensity: 0.5 },
});

function makeComponent(seasons, locationTemps) {
    const component = locationsCollapsibleFactory();
    component.seasons = seasons;
    component.locations = locationTemps.map((temps, index) => ({
        name: `Location ${index}`,
        settings: { season_based_time: false },
        seasons: temps.map(locationSeason),
    }));
    return component;
}

const temps = (component) => component.locations.map(location =>
    location.seasons.map(entry => entry.weather.temp_low));

describe('LocationsCollapsible.seasonsChanged', () => {
    const winter = season('winter'), spring = season('spring'), summer = season('summer'), autumn = season('autumn');
    const old = [winter, spring, summer, autumn];

    it('drops the deleted season\'s entry from every location', () => {
        const component = makeComponent(old, [[0, 10, 20, 15], [-5, 5, 25, 10]]);
        const updated = [winter, summer, autumn];

        component.seasons = updated;
        component.seasonsChanged(updated, old);

        expect(temps(component)).toEqual([[0, 20, 15], [-5, 25, 10]]);
    });

    it('moves location entries along with reordered seasons', () => {
        const component = makeComponent(old, [[0, 10, 20, 15]]);
        const updated = [summer, winter, autumn, spring];

        component.seasons = updated;
        component.seasonsChanged(updated, old);

        expect(temps(component)).toEqual([[20, 0, 15, 10]]);
    });

    it('adds default entries for new seasons', () => {
        const component = makeComponent(old, [[0, 10, 20, 15]]);
        const updated = [winter, spring, season('monsoon', 7), summer, autumn];

        component.seasons = updated;
        component.seasonsChanged(updated, old);

        expect(temps(component)).toEqual([[0, 10, 0, 20, 15]]);
        expect(component.locations[0].seasons[2].time).toEqual(time(7));
        expect(component.locations[0].seasons[2].weather).toEqual({
            temp_low: 0, temp_high: 0, precipitation: 0, precipitation_intensity: 0,
        });
    });

    it('keeps location data when the whole season list is replaced at once', () => {
        // e.g. a preset load: new seasons and matching new locations arrive together.
        const replaced = [season('a'), season('b')];
        const component = makeComponent(replaced, [[3, 4]]);

        component.seasonsChanged(replaced, old);

        expect(temps(component)).toEqual([[3, 4]]);
    });

    it('falls back to trimming or padding when a location is out of step with the seasons', () => {
        const component = makeComponent(old, [[0, 10, 20]]);
        const updated = [winter, spring];

        component.seasons = updated;
        component.seasonsChanged(updated, old);

        expect(temps(component)).toEqual([[0, 10]]);
    });
});

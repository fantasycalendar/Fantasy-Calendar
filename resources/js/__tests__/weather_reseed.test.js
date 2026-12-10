import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import weatherCollapsibleFactory from '../calendar/weather_collapsible.js';

/**
 * The reseed button next to the weather seed picks a new random seed.
 */
describe('weather reseed', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('sets a new non-negative whole-number seed', () => {
        const component = weatherCollapsibleFactory();
        component.weather = { seed: 826116802 };
        vi.spyOn(Math, 'random').mockReturnValue(0.123456789012345);

        component.reseed();

        expect(component.weather.seed).not.toBe(826116802);
        expect(Number.isInteger(component.weather.seed)).toBe(true);
        expect(component.weather.seed).toBeGreaterThanOrEqual(0);
    });

    it('is wired to the reseed button', () => {
        const blade = readFileSync(resolve(__dirname, '../../views/components/weather-collapsible.blade.php'), 'utf-8');
        expect(blade).toMatch(/id='reseed_seasons'[^>]*@click="reseed"/);
    });
});

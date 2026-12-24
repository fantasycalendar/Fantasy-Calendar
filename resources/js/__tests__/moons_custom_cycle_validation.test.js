import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import moonsCollapsible from '../calendar/moons_collapsible.js';

/**
 * Moon sprites only go up to phase 39, so a custom phase cycle using a higher
 * number is an error that blocks saving.
 */
function validate(moons) {
    const component = moonsCollapsible();
    component.moons = moons;
    return component.validateMoons().map(error => error.message);
}

const moon = (name, custom_cycle) => ({ name, custom_phase: true, custom_cycle });

describe('moon custom cycle validation', () => {
    it('reports a custom cycle above 39', () => {
        expect(validate([moon('Luna', '0,10,20,40')]))
            .toEqual(['Luna has an invalid custom cycle. 39 is the highest possible number.']);
    });

    it('accepts cycles up to 39, and moons without a custom phase', () => {
        expect(validate([
            moon('Luna', '0,10,20,39'),
            { name: 'Plain', custom_phase: false, custom_cycle: '', cycle: 28 },
        ])).toEqual([]);
    });

    it('runs when the moons change', () => {
        expect(Object.keys(moonsCollapsible().validators)).toContain('moons');
    });

    it('shows the error next to the custom phase input', () => {
        const blade = readFileSync(resolve(__dirname, '../../views/components/moons-collapsible.blade.php'), 'utf-8');
        expect(blade).toContain('x-text="getCustomCycleErrorMsg(moon) || getCustomCycleMessage(moon)"');
    });
});

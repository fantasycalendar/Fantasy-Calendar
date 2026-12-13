import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import clockCollapsible from '../calendar/clock_collapsible.js';

/**
 * An enabled clock needs at least one hour per day and one minute per hour;
 * time maths divides by both.
 */
function validate(clock) {
    const component = clockCollapsible();
    component.clock = clock;
    return component.validateClock().map(error => error.message);
}

describe('clock validation', () => {
    it('reports zero hours on an enabled clock', () => {
        expect(validate({ enabled: true, hours: 0, minutes: 60 }))
            .toEqual(['If the clock is enabled, you need to have more than 0 hours per day.']);
    });

    it('reports zero minutes on an enabled clock', () => {
        expect(validate({ enabled: true, hours: 24, minutes: 0 }))
            .toEqual(['If the clock is enabled, you need to have more than 0 minutes per hour.']);
    });

    it('accepts a normal clock, and ignores a disabled one', () => {
        expect(validate({ enabled: true, hours: 24, minutes: 60 })).toEqual([]);
        expect(validate({ enabled: false, hours: 0, minutes: 0 })).toEqual([]);
    });

    it('runs when the clock changes', () => {
        expect(Object.keys(clockCollapsible().validators)).toContain('clock');
    });

    it("doesn't let the hours button go below 1", () => {
        const blade = readFileSync(resolve(__dirname, '../../views/components/clock-collapsible.blade.php'), 'utf-8');
        expect(blade).toContain('@click="clock.hours = Math.max(1, clock.hours - 1)"');
    });
});

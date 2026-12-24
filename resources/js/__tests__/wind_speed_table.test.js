import { describe, it, expect } from 'vitest';
import { pick_from_table } from '../calendar/calendar_functions';
import { preset_data } from '../calendar/calendar_variables';

/**
 * Wind speed is picked from a cumulative-weight table with a dice roll: up to
 * 19 on normal days, up to 30 on storm days (an extra 1d10). Every speed must
 * be reachable, with the storm-only speeds above 19 — as in the original
 * separate storm table (Violent storm up to 28, Hurricane 29-30).
 */
const speedFor = (roll) => pick_from_table(roll, preset_data.wind.speed, true).key;

describe('wind speed table', () => {
    it.each([
        [1, 'Calm'],
        [19, 'Storm'],
        [20, 'Violent storm'],
        [28, 'Violent storm'],
        [29, 'Hurricane'],
        [30, 'Hurricane'],
    ])('roll %i is %s', (roll, speed) => {
        expect(speedFor(roll)).toBe(speed);
    });

    it('covers every possible roll', () => {
        for (let roll = 1; roll <= 30; roll++) {
            expect(speedFor(roll), `roll ${roll}`).toBeTruthy();
        }
    });
});

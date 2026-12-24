import { describe, it, expect } from 'vitest';
import seasonsCollapsible from '../calendar/seasons_collapsible.js';

/**
 * Validation messages are shown as plain text (x-text), so they must not
 * contain markup — it would show up as literal tags.
 */
function validate({ periodic, seasons, months }) {
    const component = seasonsCollapsible();
    component.settings = { periodic_seasons: periodic };
    component.seasons = seasons;
    component.months = months;
    return component.validateSeasons().map((error) => error.message);
}

const month = (interval = 1) => ({ interval });

describe('season validation messages', () => {
    it.each([
        ['zero transition', { periodic: true, seasons: [{ name: 'Dry', transition_length: 0 }], months: [] },
            `Season "Dry" can't have 0 transition length.`],
        ['missing month', { periodic: false, seasons: [{ name: 'Dry', timespan: 3, day: 1 }], months: [month()] },
            `Season "Dry" is now on a non-existent month!`],
        ['leaping month', { periodic: false, seasons: [{ name: 'Dry', timespan: 0, day: 1 }], months: [month(4)] },
            `Season "Dry" can't be on a leaping month.`],
        ['same day', { periodic: false, seasons: [{ name: 'Dry', timespan: 0, day: 1 }, { name: 'Wet', timespan: 0, day: 1 }], months: [month()] },
            `Season "Dry" and "Wet" cannot be on the same month and day.`],
    ])('%s', (_, input, message) => {
        const messages = validate(input);

        expect(messages).toContain(message);
        messages.forEach((text) => expect(text).not.toMatch(/<[a-z/]/i));
    });
});

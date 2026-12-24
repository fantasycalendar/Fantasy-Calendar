import { describe, it, expect, vi } from 'vitest';

vi.mock('axios', () => ({ default: {} }));
vi.mock('sweetalert2', () => ({ default: {} }));
vi.mock('../calendar/page_functions', () => ({ notify: vi.fn() }));
vi.mock('../calendar/calendar_ajax_functions', () => ({ _update_dynamic: vi.fn() }));

const { default: linkingFactory } = await import('../calendar/calendar_linking_collapsible.js');

/**
 * The date selector works in internal years (it shows display years), and its
 * days start at 1. A new link defaults to the start of the parent's current
 * year.
 */
function makeComponent(year, year_zero_exists) {
    const component = linkingFactory();
    component.$store = {
        calendar: {
            static_data: { settings: { year_zero_exists } },
            dynamic_data: { year, timespan: 5, day: 12 },
        },
    };
    return component;
}

describe('new calendar link default date', () => {
    it('starts at the beginning of the current year without year zero', () => {
        // Display year 2026 is internal year 2025 when there's no year zero.
        expect(makeComponent(2026, false).getRelativeStartDate({})).toEqual({ year: 2025, timespan: 0, day: 1 });
    });

    it('starts at the beginning of the current year with year zero', () => {
        expect(makeComponent(2026, true).getRelativeStartDate({})).toEqual({ year: 2026, timespan: 0, day: 1 });
    });

    it('uses the stored link date for linked calendars', () => {
        const linked = { parent_link_date: ['2019', '3', '4'] };
        expect(makeComponent(2026, false).getRelativeStartDate(linked)).toEqual({ year: 2019, timespan: 3, day: 4 });
    });
});

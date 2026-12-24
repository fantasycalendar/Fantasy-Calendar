import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { date_manager } from '../calendar/calendar_functions.js';

/**
 * Date changes from the current/selected date controls go through
 * reconcileDateChange. Changing only the month must cap the day to the new
 * month (Jan 31 -> Feb 28), not re-apply the old day and overflow past it.
 */
const gregorian = JSON.parse(readFileSync(
    resolve(__dirname, '../../../database/seeders/presets/gregorian.json'),
    'utf-8',
));
const static_data = gregorian.static_data;

const JAN = 0, FEB = 1, MAR = 2, APR = 3, JUN = 5, DEC = 11;

function change(from, to) {
    return date_manager.reconcileDateChange(static_data, from, to);
}

const date = (year, timespan, day) => ({ year, timespan, day });

describe('date_manager.reconcileDateChange', () => {
    it('caps the day when moving to a shorter next month', () => {
        expect(change(date(2023, JAN, 31), date(2023, FEB, 31))).toEqual(date(2023, FEB, 28));
    });

    it('caps the day when moving to a shorter previous month', () => {
        expect(change(date(2023, MAR, 31), date(2023, FEB, 31))).toEqual(date(2023, FEB, 28));
        expect(change(date(2024, MAR, 31), date(2024, FEB, 31))).toEqual(date(2024, FEB, 29));
    });

    it('caps the day when moving to a shorter month by more than one', () => {
        expect(change(date(2023, MAR, 31), date(2023, APR, 31))).toEqual(date(2023, APR, 30));
    });

    it('rolls the month into the next year', () => {
        expect(change(date(2023, DEC, 31), date(2023, DEC + 1, 31))).toEqual(date(2024, JAN, 31));
    });

    it('rolls the month into the previous year', () => {
        expect(change(date(2023, JAN, 15), date(2023, -1, 15))).toEqual(date(2022, DEC, 15));
    });

    it('still overflows a changed day into the neighbouring month', () => {
        expect(change(date(2023, JAN, 31), date(2023, JAN, 32))).toEqual(date(2023, FEB, 1));
        expect(change(date(2023, MAR, 1), date(2023, MAR, 0))).toEqual(date(2023, FEB, 28));
    });

    it('keeps the month when changing year from a day the month lacks that year', () => {
        expect(change(date(2024, FEB, 29), date(2025, FEB, 29))).toEqual(date(2025, FEB, 28));
    });

    it('sets a full date', () => {
        expect(change(date(2023, JAN, 31), date(2023, FEB, 15))).toEqual(date(2023, FEB, 15));
        expect(change(date(2023, JAN, 31), date(2025, JUN, 10))).toEqual(date(2025, JUN, 10));
    });

    it('leaves the date alone when nothing changes', () => {
        expect(change(date(2023, JAN, 31), date(2023, JAN, 31))).toEqual(date(2023, JAN, 31));
    });
});

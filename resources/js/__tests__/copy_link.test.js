// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('alpinejs', () => ({ default: { store: () => ({ hash: 'abc123' }) } }));

const { copy_link } = await import('../calendar/page_functions.js');

describe('copy_link', () => {
    let writeText;
    let notifications;

    beforeEach(() => {
        writeText = vi.fn(() => Promise.resolve());
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
        Object.defineProperty(navigator, 'permissions', {
            value: { query: vi.fn(() => Promise.resolve({ state: 'granted' })) },
            configurable: true,
        });
        notifications = [];
        window.addEventListener('notify', (e) => notifications.push(e.detail));
    });

    it('copies a link to the date when the clipboard is allowed', async () => {
        copy_link({ year: 2026, timespan_number: 3, day: 6 });
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/calendars/abc123?year=2026&month=3&day=6`);
        expect(notifications).toEqual([expect.objectContaining({ type: 'success' })]);
    });
});

// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

vi.mock('../calendar/calendar_ajax_functions.js', () => ({}));
vi.mock('../calendar/page_functions', () => ({ notify: vi.fn() }));

const { default: saveButtonFactory } = await import('../calendar/save_button.js');

/**
 * Leaving the edit page with unsaved changes asks first, except when the page
 * itself navigates away on purpose (e.g. after deleting the calendar).
 */
const beforeUnload = () => ({ preventDefault: vi.fn(), returnValue: undefined });

describe('save button leave warning', () => {
    it('asks before leaving with unsaved changes', () => {
        const button = saveButtonFactory();
        button.has_changes = true;
        const event = beforeUnload();

        button.confirmLeave(event);

        expect(event.preventDefault).toHaveBeenCalled();
        expect(event.returnValue).toBe('');
    });

    it('lets the page go when there is nothing to save', () => {
        const button = saveButtonFactory();
        const event = beforeUnload();

        button.confirmLeave(event);

        expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('lets the page go when leaving was allowed', () => {
        const button = saveButtonFactory();
        button.has_changes = true;
        button.allowLeaving();
        const event = beforeUnload();

        button.confirmLeave(event);

        expect(event.preventDefault).not.toHaveBeenCalled();
    });

    it('is wired up on the button, and deleting the calendar allows leaving', () => {
        const blade = readFileSync(resolve(__dirname, '../../views/components/save-button.blade.php'), 'utf-8');
        expect(blade).toContain('@beforeunload.window="confirmLeave"');
        expect(blade).toContain('@allow-leaving.window="allowLeaving"');

        const viewOptions = readFileSync(resolve(__dirname, '../calendar/view_options.js'), 'utf-8');
        expect(viewOptions).toMatch(/\$dispatch\('allow-leaving'\);\s*window\.location = '\/calendars';/);
    });
});

// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';

const swal = vi.hoisted(() => ({}));
vi.mock('sweetalert2', () => ({ default: swal }));
const axios = vi.hoisted(() => ({}));
vi.mock('axios', () => ({ default: axios }));

vi.mock('alpinejs', () => ({ default: { store: () => store } }));

/**
 * The create page's autosave is one localStorage key. Discarding it (Start
 * Over) or finishing (calendar created) must not wipe the site's other keys,
 * such as the embed page's API token.
 */
const store = vi.hoisted(() => ({
    calendar_name: 'Test',
    dynamic_data: {},
    static_data: {},
    events: [],
    event_categories: [],
    base_url: (path) => path,
}));

beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('autosave', '{"calendar_name":"Draft"}');
    localStorage.setItem('api_token', 'secret');
    window.Alpine = { store: () => store };
});

describe('autosave cleanup', () => {
    it('creating the calendar removes only the autosave', async () => {
        Object.assign(axios, { post: vi.fn(() => Promise.resolve({ data: { hash: 'abc' } })) });
        delete window.location;
        window.location = { href: '' };
        const { create_calendar } = await import('../calendar/calendar_ajax_functions.js');

        await create_calendar();

        expect(localStorage.getItem('autosave')).toBeNull();
        expect(localStorage.getItem('api_token')).toBe('secret');
    });

    it('starting over removes only the autosave', async () => {
        Object.assign(swal, { fire: vi.fn(() => Promise.resolve({ dismiss: 'cancel' })) });
        const { default: createPageFactory } = await import('../calendar/calendar_create_page.js');
        const page = createPageFactory({});

        await page.queryAutoload();
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(localStorage.getItem('autosave')).toBeNull();
        expect(localStorage.getItem('api_token')).toBe('secret');
    });
});

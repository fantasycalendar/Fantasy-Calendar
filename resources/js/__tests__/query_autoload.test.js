// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';

const swal = vi.hoisted(() => ({}));
vi.mock('sweetalert2', () => ({ default: swal }));
import createPageFactory from '../calendar/calendar_create_page.js';

/**
 * queryAutoload() resolves with whether the user chose to resume their
 * unsaved calendar — after they answer the prompt.
 */
function makePage(answer) {
    Object.assign(swal, { fire: vi.fn(() => Promise.resolve(answer)) });
    const page = createPageFactory({});
    page.autoload = vi.fn();
    return page;
}

describe('queryAutoload', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('resolves false straight away when there is nothing saved', async () => {
        const page = makePage({});

        await expect(page.queryAutoload()).resolves.toBe(false);
        expect(swal.fire).not.toHaveBeenCalled();
    });

    it('resolves true when the user continues', async () => {
        localStorage.setItem('autosave', '{}');
        const page = makePage({ dismiss: undefined });

        await expect(page.queryAutoload()).resolves.toBe(true);
        expect(page.autoload).toHaveBeenCalledWith(true);
    });

    it('resolves false when the user starts over', async () => {
        localStorage.setItem('autosave', '{}');
        const page = makePage({ dismiss: 'cancel' });

        await expect(page.queryAutoload()).resolves.toBe(false);
        expect(page.autoload).not.toHaveBeenCalled();
    });
});

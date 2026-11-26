// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import contextMenuFactory from '../context-menu.js';

/**
 * The context menu opens at the pointer, stays inside the window, and is
 * actually hidden (not just transparent and moved off-screen) when closed.
 */
function makeMenu({ width = 200, height = 150 } = {}) {
    const ticks = [];
    const menu = Object.assign(contextMenuFactory(), {
        $el: { offsetWidth: width, offsetHeight: height },
        $nextTick: (callback) => ticks.push(callback),
    });
    const flush = () => ticks.splice(0).forEach((tick) => tick());
    return { menu, flush };
}

const openAt = (menu, clientX, clientY) =>
    menu.activate({ detail: { items: [{ name: 'Item', visible: true, callback: vi.fn() }], click: { clientX, clientY } } });

describe('context menu', () => {
    beforeEach(() => {
        window.innerWidth = 1000;
        window.innerHeight = 800;
    });

    it('is closed until opened, and closed again afterwards', () => {
        const { menu, flush } = makeMenu();
        expect(menu.open).toBe(false);

        openAt(menu, 100, 100);
        flush();
        expect(menu.open).toBe(true);

        menu.deactivate();
        expect(menu.open).toBe(false);
        expect(menu.items).toEqual([]);
    });

    it('opens at the pointer', () => {
        const { menu, flush } = makeMenu();

        openAt(menu, 100, 120);
        flush();

        expect([menu.x, menu.y]).toEqual([100, 120]);
    });

    it('stays inside the window near the right and bottom edges', () => {
        const { menu, flush } = makeMenu({ width: 200, height: 150 });

        openAt(menu, 950, 780);
        flush();

        expect(menu.x + 200).toBeLessThanOrEqual(1000);
        expect(menu.y + 150).toBeLessThanOrEqual(800);
        expect(menu.x).toBeGreaterThanOrEqual(0);
        expect(menu.y).toBeGreaterThanOrEqual(0);
    });

    it('is shown only while open, closes on Escape, scroll and resize, and is fixed to the viewport', () => {
        const blade = readFileSync(resolve(__dirname, '../../views/components/context-menu.blade.php'), 'utf-8');
        const scss = readFileSync(resolve(__dirname, '../../sass/calendar/tooltips.scss'), 'utf-8');

        expect(blade).toContain('x-show="open"');
        expect(blade).toMatch(/@keydown\.escape\.window="open && deactivate\(\)"/);
        expect(blade).toMatch(/@scroll\.window\.capture="open && deactivate\(\)"/);
        expect(blade).toMatch(/@resize\.window="open && deactivate\(\)"/);
        expect(scss).toMatch(/#context_menu \{[^}]*position: fixed;/);
    });
});

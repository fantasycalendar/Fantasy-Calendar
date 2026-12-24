import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

/**
 * collapsible_component.js reconciles SortableJS reorders by writing Alpine's
 * private `_x_prevKeys` on x-for templates. If an Alpine upgrade renames or
 * drops it, drag-reordering sidebar lists would silently revert; this is the
 * tripwire.
 */
describe('Alpine internals we depend on', () => {
    it('x-for still tracks its key order in _x_prevKeys', () => {
        const alpine = readFileSync(resolve(__dirname, '../../../node_modules/alpinejs/dist/module.esm.js'), 'utf-8');

        expect(alpine).toMatch(/templateEl\._x_prevKeys = keys/);
        expect(alpine).toMatch(/let prevKeys = el\._x_prevKeys/);
    });
});

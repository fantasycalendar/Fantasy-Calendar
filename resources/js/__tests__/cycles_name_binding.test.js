import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

/**
 * Cycle names are strings, so x-model on the x-for loop variable only
 * reassigns that local copy; edits must bind through the array index.
 */
describe('cycle name inputs', () => {
    it('bind each input to its entry in cycle.names', () => {
        const blade = readFileSync(
            resolve(__dirname, '../../views/components/cycles-collapsible.blade.php'),
            'utf-8',
        );

        expect(blade).toContain(`x-for="(name, name_index) in cycle.names"`);
        expect(blade).toContain(`x-model.debounce.1000='cycle.names[name_index]'`);
    });
});

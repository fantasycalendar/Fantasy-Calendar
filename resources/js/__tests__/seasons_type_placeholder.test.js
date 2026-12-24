// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

/**
 * A season without a type must not look like it's set to the first option.
 */
describe('season type select', () => {
    const blade = readFileSync(resolve(__dirname, '../../views/components/seasons-collapsible.blade.php'), 'utf-8');

    it('has a placeholder that is selected when no type is set', () => {
        expect(blade).toMatch(/<option value="" disabled :selected="!season\.type">Choose a type<\/option>/);
    });
});

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

/**
 * A dated season can point at a month that's since been deleted (validation
 * then reports it). Its day select must still render, not throw.
 */
describe('season day select', () => {
    const blade = readFileSync(resolve(__dirname, '../../views/components/seasons-collapsible.blade.php'), 'utf-8');

    it('tolerates a season on a month that no longer exists', () => {
        const expression = blade.match(/x-for="\(day, day_index\) in ([^"]+)"/)[1];
        const evaluate = new Function('_', 'months', 'season', `return ${expression};`);
        const _ = { range: (start, end) => Array.from({ length: Math.max(0, end - start) }, (__, i) => start + i) };

        expect(() => evaluate(_, [{ length: 30 }], { timespan: 3 })).not.toThrow();
        expect(evaluate(_, [{ length: 30 }], { timespan: 0 })).toHaveLength(30);
    });
});

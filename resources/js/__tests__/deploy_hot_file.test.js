import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

/**
 * `public/hot` exists while the Vite dev server runs, and makes @vite point
 * every page at that dev server. Deploys package the local working tree, so it
 * must never ship.
 */
const root = resolve(__dirname, '../../..');

describe('the Vite hot file', () => {
    it('is left out of the Lambda package', () => {
        const serverless = readFileSync(resolve(root, 'serverless.yml'), 'utf-8');
        expect(serverless).toMatch(/^\s*- public\/hot\s*$/m);
    });

    it('is removed by every makefile deploy before building', () => {
        const makefile = readFileSync(resolve(root, 'makefile'), 'utf-8');
        const targets = ['real_deploy_dev', 'real_deploy_prd', 'quick_deploy_dev', 'quick_deploy_prod'];

        for (const target of targets) {
            const recipe = makefile.split(new RegExp(`^${target}:`, 'm'))[1]?.split(/^\S/m)[0] ?? '';
            const removed = recipe.indexOf('rm -f public/hot');
            const built = recipe.indexOf('npm run build');

            expect(removed, target).toBeGreaterThan(-1);
            expect(removed, target).toBeLessThan(built);
        }
    });
});

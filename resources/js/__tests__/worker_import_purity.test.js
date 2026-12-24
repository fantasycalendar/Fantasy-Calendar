import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';

/**
 * Code reachable from the web worker runs where there is no window, document,
 * Alpine or swal. Follow the worker's imports and fail on any page-only
 * reference, so it shows up here rather than as a crashed event test.
 */
const ENTRY = resolve(__dirname, '../webworkers/worker_event_tester.js');
const PAGE_ONLY = [/\bwindow\./, /\bdocument\./, /\bswal\b/, /['"]alpinejs['"]/, /\bAlpine\b/, /\bnavigator\.(clipboard|permissions)\b/];

function resolveImport(from, specifier) {
    if (!specifier.startsWith('.')) return null;
    const base = resolve(dirname(from), specifier);
    return [base, `${base}.js`, resolve(base, 'index.js')].find((path) => existsSync(path) && path.endsWith('.js'));
}

function reachableFiles(entry) {
    const seen = new Set();
    const queue = [entry];
    while (queue.length) {
        const file = queue.pop();
        if (seen.has(file)) continue;
        seen.add(file);
        const source = readFileSync(file, 'utf-8');
        for (const [, specifier] of source.matchAll(/(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]/g)) {
            const target = resolveImport(file, specifier);
            if (target) queue.push(target);
        }
    }
    return [...seen];
}

const stripComments = (line) => line.replace(/\/\/.*$/, '');

describe('web worker imports', () => {
    const files = reachableFiles(ENTRY);

    it('include the calendar calculation modules', () => {
        const names = files.map((file) => file.split('/').pop());
        expect(names).toEqual(expect.arrayContaining(['calendar_workers.js', 'calendar_functions.js', 'calendar_season_generator.js']));
    });

    it('never touch page-only globals', () => {
        const offences = [];
        for (const file of files) {
            readFileSync(file, 'utf-8').split('\n').forEach((line, index) => {
                const code = stripComments(line);
                if (code.trim().startsWith('*')) return;
                if (PAGE_ONLY.some((pattern) => pattern.test(code))) {
                    offences.push(`${file.split('resources/js/')[1]}:${index + 1}: ${line.trim()}`);
                }
            });
        }
        expect(offences).toEqual([]);
    });
});

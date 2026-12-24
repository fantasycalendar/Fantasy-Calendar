import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'fs';
import { resolve, relative } from 'path';

/**
 * Modules import the libraries they use, rather than relying on app.js having
 * put them on `window` first. (The window globals stay, for inline Blade
 * expressions.)
 */
const ROOT = resolve(__dirname, '..');
const LIBRARIES = {
    _: /(^|[^\w.$])_\.\w/,
    swal: /(^|[^\w.$])swal\.\w/,
    axios: /(^|[^\w.$])axios\.\w/,
    Sortable: /(^|[^\w.$])Sortable\.\w/,
};

function modules(dir) {
    return readdirSync(dir).flatMap((name) => {
        const path = resolve(dir, name);
        if (statSync(path).isDirectory()) return ['__tests__', 'node_modules', 'vendor'].includes(name) ? [] : modules(path);
        return path.endsWith('.js') ? [path] : [];
    });
}

const code = (source) => source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '')
    .replace(/`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, '""');

const imports = (source, name) => new RegExp(
    `import\\s+(?:${name}\\b|\\{[^}]*\\b${name}\\b[^}]*\\}|\\w+\\s*,\\s*\\{[^}]*\\b${name}\\b)[^;]*from|import\\s+\\*\\s+as\\s+${name}\\b`,
).test(source);

describe('module imports', () => {
    it('import every library they use', () => {
        const missing = [];
        for (const file of modules(ROOT)) {
            const source = readFileSync(file, 'utf-8');
            const body = code(source);
            for (const [name, usage] of Object.entries(LIBRARIES)) {
                if (usage.test(body) && !imports(source, name)) {
                    missing.push(`${relative(ROOT, file)}: ${name}`);
                }
            }
        }
        expect(missing).toEqual([]);
    });
});

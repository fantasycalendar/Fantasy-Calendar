import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { resolve, join } from 'path';

/**
 * Static assets live in one of two places:
 *  - resources/images, loaded through Vite (hashed, under /build), for things
 *    our own pages use;
 *  - public/images, committed, for things that need a fixed URL (emails,
 *    social previews, the web manifest, avatars) or that the server reads.
 * Nothing builds /resources/... any more, so nothing may point there.
 */
const root = resolve(__dirname, '../../..');

function filesUnder(dir, extensions) {
    const full = join(root, dir);
    if (!existsSync(full)) return [];
    return readdirSync(full).flatMap((name) => {
        const path = join(full, name);
        if (statSync(path).isDirectory()) return filesUnder(join(dir, name), extensions);
        return extensions.some((ext) => name.endsWith(ext)) ? [join(dir, name)] : [];
    });
}

const sources = [
    ...filesUnder('app', ['.php']),
    ...filesUnder('config', ['.php']),
    ...filesUnder('resources/views', ['.php']),
    ...filesUnder('resources/sass', ['.scss', '.css']),
    ...filesUnder('.github/workflows', ['.yml']),
    'resources/images/site.webmanifest',
];

const legacyResourcePaths = [
    /(?<!Vite::)asset\(\s*['"]\/?resources\//,
    /https?:\/\/[^\s'")]*\/\/?resources\//,
    /url\(\s*['"]?\/?resources\//,
    /['"]\/resources\//,
];

describe('static asset paths', () => {
    it.each(sources)('%s does not point at /resources/', (file) => {
        const content = readFileSync(join(root, file), 'utf-8');
        for (const pattern of legacyResourcePaths) {
            expect(content, `${file} matches ${pattern}`).not.toMatch(pattern);
        }
    });

    it('points fixed-path asset() calls at committed public files', () => {
        const missing = [];
        for (const file of sources) {
            const content = readFileSync(join(root, file), 'utf-8');
            for (const [, path] of content.matchAll(/(?<!Vite::)asset\(\s*['"]\/?(images\/[^'"]+)['"]/g)) {
                if (!existsSync(join(root, 'public', path))) missing.push(`${file}: ${path}`);
            }
        }
        expect(missing).toEqual([]);
    });

    it('points files the server reads at committed public files', () => {
        const missing = [];
        for (const file of filesUnder('app', ['.php'])) {
            const content = readFileSync(join(root, file), 'utf-8');
            for (const [, path] of content.matchAll(/public_path\(\s*['"]([^'"]+)['"]/g)) {
                if (!existsSync(join(root, 'public', path))) missing.push(`${file}: ${path}`);
            }
        }
        expect(missing).toEqual([]);
    });

    it('serves the maintenance and premium warning images from public/', () => {
        const maintenance = readFileSync(join(root, 'app/Http/Middleware/PreventRequestsDuringMaintenance.php'), 'utf-8');
        const controller = readFileSync(join(root, 'app/Http/Controllers/CalendarController.php'), 'utf-8');

        expect(maintenance).toContain("public_path('images/discord/maintenance-warning.png')");
        expect(controller).toContain("public_path('images/discord/premium-warning.png')");
    });

    it('gives the web manifest icons fixed public paths', () => {
        const manifest = JSON.parse(readFileSync(join(root, 'resources/images/site.webmanifest'), 'utf-8'));
        for (const icon of manifest.icons) {
            expect(icon.src).toMatch(/^\/images\//);
            expect(existsSync(join(root, 'public', icon.src))).toBe(true);
        }
    });

    it('loads stylesheet images through Vite, relative to the stylesheet', () => {
        for (const file of filesUnder('resources/sass', ['.scss'])) {
            const content = readFileSync(join(root, file), 'utf-8');
            for (const [, path] of content.matchAll(/url\(\s*['"]?(\.\.?\/[^'")]+)['"]?\s*\)/g)) {
                expect(existsSync(resolve(root, file, '..', path)), `${file}: ${path}`).toBe(true);
            }
        }
    });

    it('keeps old hashed build files on deploy', () => {
        const serverless = readFileSync(join(root, 'serverless.yml'), 'utf-8');
        expect(serverless).toMatch(/deleteRemoved:\s*false/);
    });
});

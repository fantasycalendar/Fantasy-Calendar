import { describe, it, expect, vi, afterEach } from 'vitest';
import { execution_time } from '../calendar/calendar_functions';

/**
 * Calendar build/render timing logs are a dev aid: only under the Vite dev
 * server, never in built assets.
 */
describe('execution_time', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.restoreAllMocks();
    });

    it('logs timings in development', () => {
        vi.stubEnv('DEV', true);
        const log = vi.spyOn(console, 'log').mockImplementation(() => {});

        execution_time.start('Rebuilding calendar...');
        execution_time.end('Rebuilding calendar took:');

        expect(log).toHaveBeenCalledTimes(2);
        expect(log.mock.calls[1][0]).toMatch(/^Rebuilding calendar took: [\d.]+ms$/);
    });

    it('stays silent in built assets', () => {
        vi.stubEnv('DEV', false);
        const log = vi.spyOn(console, 'log').mockImplementation(() => {});

        execution_time.start('Rebuilding calendar...');
        execution_time.end('Rebuilding calendar took:');

        expect(log).not.toHaveBeenCalled();
    });
});

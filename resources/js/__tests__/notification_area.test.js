import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { notificationArea, notificationToast } from '../notification-area.js';

/**
 * Toasts fade out after a moment unless hovered; hovering one that's already
 * fading brings it back. Closing one dismisses it for good.
 */
function makeToast() {
    const removed = [];
    const toast = Object.assign(notificationToast(), {
        notification: { id: 1 },
        remove: (notification) => removed.push(notification),
        $nextTick: (callback) => callback(),
    });
    toast.init();
    return { toast, removed };
}

describe('notification toast', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('fades out and is removed on its own', () => {
        const { toast, removed } = makeToast();
        expect(toast.show).toBe(true);

        vi.advanceTimersByTime(2000);
        expect(toast.show).toBe(false);
        vi.advanceTimersByTime(500);
        expect(removed).toHaveLength(1);
    });

    it('stays while hovered', () => {
        const { toast, removed } = makeToast();

        toast.hold();
        vi.advanceTimersByTime(10000);

        expect(toast.show).toBe(true);
        expect(removed).toHaveLength(0);
    });

    it('comes back when hovered while fading, then fades again after the pointer leaves', () => {
        const { toast, removed } = makeToast();
        vi.advanceTimersByTime(2100);
        expect(toast.show).toBe(false);

        toast.hold();
        vi.advanceTimersByTime(1000);
        expect(toast.show).toBe(true);
        expect(removed).toHaveLength(0);

        toast.release();
        vi.advanceTimersByTime(2500);
        expect(removed).toHaveLength(1);
    });

    it('does not start several fade timers when the pointer leaves more than once', () => {
        const { toast, removed } = makeToast();

        toast.release();
        toast.release();
        vi.advanceTimersByTime(2500);

        expect(removed).toHaveLength(1);
    });

    it('stays closed once dismissed, even if hovered', () => {
        const { toast, removed } = makeToast();

        toast.dismiss();
        toast.hold();
        vi.advanceTimersByTime(500);

        expect(toast.show).toBe(false);
        expect(removed).toHaveLength(1);
    });
});

describe('notification area', () => {
    const notify = (area, detail, timeStamp = 100) => area.add({ detail, timeStamp });

    it('gives every notification its own id, even after removals', () => {
        const area = notificationArea();
        notify(area, { content: 'A', type: 'info' });
        notify(area, { content: 'B', type: 'info' });
        area.remove(area.notifications[0]);
        notify(area, { content: 'C', type: 'info' });

        const ids = area.notifications.map((notification) => notification.id);
        expect(new Set(ids).size).toBe(ids.length);
    });

    it('treats "warn" as a warning', () => {
        const area = notificationArea();
        notify(area, { content: 'Careful', type: 'warn' });

        expect(area.notifications[0].type).toBe('warning');
    });
});

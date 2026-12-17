// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';

const swal = vi.hoisted(() => ({}));
vi.mock('sweetalert2', () => ({ default: swal }));
const axios = vi.hoisted(() => ({}));
vi.mock('axios', () => ({ default: axios }));

vi.mock('quill', () => ({
    default: class FakeQuill {
        constructor(element) {
            this.root = element;
            this.handlers = {};
            this.clipboard = { convert: ({ html }) => html };
        }
        on(name, handler) {
            this.handlers[name] = handler;
        }
        setContents(html) {
            if (this.root) this.root.innerHTML = html;
        }
        getSemanticHTML() {
            return this.root?.innerHTML ?? '';
        }
    },
}));

const { default: eventViewerFactory } = await import('../calendar-events-viewer.js');

/**
 * Leaving the viewer (close / edit / clone) must ask before discarding an
 * unposted comment or an in-progress comment edit — and must not ask, or act
 * twice, when there is nothing to lose.
 */
function makeViewer() {
    document.body.innerHTML = `<div id="comment-editor-0"><div></div></div>`;

    return Object.assign(eventViewerFactory(), {
        open: true,
        id: 3,
        epoch: 0,
        db_id: 99,
        user_can_comment: true,
        can_comment_on_event: true,
        comments: [{ index: 0, id: 7, content: '<p>Original comment</p>', editing: false }],
        $store: { calendar: { apiurl: '/api' } },
        $dispatch: vi.fn(),
    });
}

const closeEvent = () => ({ target: document.body });
const confirmed = () => Promise.resolve({ dismiss: undefined });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('event viewer unsaved comment guards', () => {
    beforeEach(() => {
        Object.assign(swal, { isVisible: () => false, fire: vi.fn(confirmed) });
        Object.assign(axios, { patch: vi.fn(() => Promise.resolve({ data: { success: true } })) });
    });

    it('clones straight away, once, when there is no draft', async () => {
        const viewer = makeViewer();

        viewer.confirm_clone();
        await flush();

        expect(swal.fire).not.toHaveBeenCalled();
        expect(viewer.$dispatch).toHaveBeenCalledTimes(1);
        expect(viewer.$dispatch).toHaveBeenCalledWith('event-editor-modal-clone-event', { event_id: 3, epoch: 0 });
    });

    it('asks before cloning over a draft comment, then clones once', async () => {
        const viewer = makeViewer();
        viewer.new_comment_content = '<p>Draft</p>';

        viewer.confirm_clone();
        await flush();

        expect(swal.fire).toHaveBeenCalledTimes(1);
        expect(viewer.$dispatch).toHaveBeenCalledTimes(1);
    });

    it('asks before editing the event over a draft comment', async () => {
        const viewer = makeViewer();
        viewer.new_comment_content = '<p>Draft</p>';

        viewer.confirm_edit();
        await flush();

        expect(swal.fire).toHaveBeenCalledTimes(1);
    });

    it('asks before closing over a changed, unsubmitted comment edit', async () => {
        const viewer = makeViewer();
        viewer.start_edit_comment(viewer.comments[0]);
        viewer.event_editor.root.innerHTML = '<p>Changed comment</p>';
        viewer.event_editor.handlers['text-change']();

        viewer.confirm_close(closeEvent());
        await flush();

        expect(swal.fire).toHaveBeenCalledTimes(1);
    });

    it('closes without asking when a comment edit has no changes', () => {
        const viewer = makeViewer();
        viewer.start_edit_comment(viewer.comments[0]);

        viewer.confirm_close(closeEvent());

        expect(swal.fire).not.toHaveBeenCalled();
        expect(viewer.open).toBe(false);
    });

    it('submitting an untouched edit saves the comment instead of offering to delete it', async () => {
        const viewer = makeViewer();
        viewer.start_edit_comment(viewer.comments[0]);

        viewer.submit_edit_comment(viewer.comments[0]);
        await flush();

        expect(swal.fire).not.toHaveBeenCalled();
        expect(axios.patch).toHaveBeenCalledWith('/api/eventcomment/7', { content: '<p>Original comment</p>' });
    });

    it('cancelling an edit forgets its content', () => {
        const viewer = makeViewer();
        viewer.start_edit_comment(viewer.comments[0]);

        viewer.cancel_edit_comment();

        expect(viewer.editing_comment_content).toBe('');
    });
});

describe('submitting a comment edit', () => {
    beforeEach(() => {
        Object.assign(swal, { isVisible: () => false, fire: vi.fn(confirmed) });
    });

    const editTo = (viewer, html) => {
        viewer.start_edit_comment(viewer.comments[0]);
        viewer.event_editor.root.innerHTML = html;
        viewer.event_editor.handlers['text-change']();
    };

    it('applies the edit once the server accepts it', async () => {
        Object.assign(axios, { patch: vi.fn(() => Promise.resolve({ data: { success: true } })) });
        const viewer = makeViewer();
        editTo(viewer, '<p>Changed</p>');

        viewer.submit_edit_comment(viewer.comments[0]);
        await flush();

        expect(viewer.comments[0].content).toBe('<p>Changed</p>');
        expect(viewer.comments[0].editing).toBe(false);
    });

    it.each([
        ['rejects it', () => Promise.resolve({ data: { success: false, message: 'Nope' } })],
        ['fails', () => Promise.reject(new Error('Network Error'))],
    ])('keeps the original and the open edit when the server %s', async (_, response) => {
        Object.assign(axios, { patch: vi.fn(response) });
        const notifications = [];
        const listener = (e) => notifications.push(e.detail);
        window.addEventListener('notify', listener);
        const viewer = makeViewer();
        editTo(viewer, '<p>Changed</p>');

        viewer.submit_edit_comment(viewer.comments[0]);
        await flush();
        window.removeEventListener('notify', listener);

        expect(viewer.comments[0].content).toBe('<p>Original comment</p>');
        expect(viewer.comments[0].editing).toBe(true);
        expect(notifications).toEqual([expect.objectContaining({ type: 'error' })]);
    });
});

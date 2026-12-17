// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import Alpine from 'alpinejs';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const axios = vi.hoisted(() => ({ patch: vi.fn(() => Promise.resolve({ data: { success: true } })) }));
vi.mock('axios', () => ({ default: axios }));
vi.mock('sweetalert2', () => ({ default: { fire: vi.fn(() => Promise.resolve({})) } }));

const { default: eventViewerFactory } = await import('../calendar-events-viewer.js');

/**
 * Editing a comment uses the same semantic HTML as the description editor, so
 * bullet lists survive the server's HTML purifier.
 */
function startEditing(content) {
    const container = document.createElement('div');
    container.id = 'comment-editor-0';
    container.appendChild(document.createElement('div'));
    document.body.replaceChildren(container);

    const viewer = eventViewerFactory();
    viewer.$store = { calendar: { apiurl: '/api' } };
    viewer.$dispatch = vi.fn();
    viewer.comments = [];
    const comment = { index: 0, id: 1, content };
    viewer.start_edit_comment(comment);
    return { viewer, comment };
}

describe('editing a comment', () => {
    it('loads existing lists into the editor', () => {
        const { viewer } = startEditing('<ul><li>alpha</li><li>beta</li></ul>');

        const ops = viewer.event_editor.getContents().ops;
        expect(ops.some(op => op.attributes?.list === 'bullet')).toBe(true);
    });

    it('saves bullet lists as <ul>', () => {
        const { viewer } = startEditing('<p>text</p>');

        viewer.event_editor.setText('one\ntwo\n');
        viewer.event_editor.formatLine(0, 8, 'list', 'bullet');

        expect(viewer.editing_comment_content).toContain('<ul><li>one</li><li>two</li></ul>');
    });

    it("keeps working after loading through Alpine's reactive proxy", () => {
        const container = document.createElement('div');
        container.id = 'comment-editor-0';
        container.appendChild(document.createElement('div'));
        document.body.replaceChildren(container);

        const viewer = Alpine.reactive(eventViewerFactory());
        viewer.comments = [];
        const comment = { index: 0, id: 1, content: '<p>Existing</p><ul><li>item</li></ul>' };
        viewer.start_edit_comment(comment);

        const quill = Alpine.raw(viewer.event_editor);
        expect(quill.scroll.find(quill.root.firstChild)).not.toBeNull();

        quill.formatLine(0, 1, 'list', 'bullet');
        expect(viewer.editing_comment_content).toContain('<ul><li>Existing</li><li>item</li></ul>');
    });

    it('shows descriptions and comments with list styling', () => {
        const blade = readFileSync(resolve(__dirname, '../../views/layouts/event.blade.php'), 'utf-8');
        expect(blade).toContain(`class="col-12 rich-text" x-html='data.description'`);
        expect(blade).toContain(`class='event_comment_body rich-text'`);
    });

    it('treats an emptied editor as an empty comment', () => {
        const { viewer, comment } = startEditing('<p>text</p>');
        viewer.delete_comment = vi.fn();

        viewer.event_editor.setText('');
        viewer.submit_edit_comment(comment);

        expect(viewer.delete_comment).toHaveBeenCalledWith(comment);
    });
});

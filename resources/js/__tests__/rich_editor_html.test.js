// @vitest-environment happy-dom
import { describe, it, expect, vi } from 'vitest';
import Alpine from 'alpinejs';
import richEditorFactory from '../rich-editor.js';

/**
 * Descriptions are saved as plain, semantic HTML (real <ul>/<ol>, headings)
 * because the server's HTML purifier drops Quill's internal markup, which
 * turned bullet lists into numbered ones. Existing HTML is loaded through
 * Quill's parser so lists and headings from older editors come through.
 */
function makeEditor() {
    const element = document.createElement('div');
    document.body.appendChild(element);
    const editor = Object.assign(richEditorFactory(), { $refs: { quill: element } });
    editor.init();
    return editor;
}

describe('rich editor HTML', () => {
    it('saves bullet lists as <ul>', () => {
        const editor = makeEditor();

        editor.quill.insertText(0, 'one\ntwo\n');
        editor.quill.formatLine(0, 8, 'list', 'bullet');

        expect(editor.value).toContain('<ul><li>one</li><li>two</li></ul>');
    });

    it('saves numbered lists as <ol> and headings as headings', () => {
        const editor = makeEditor();

        editor.quill.insertText(0, 'Title\nfirst\n');
        editor.quill.formatLine(0, 1, 'header', 2);
        editor.quill.formatLine(6, 1, 'list', 'ordered');

        expect(editor.value).toContain('<h2>Title</h2>');
        expect(editor.value).toContain('<ol><li>first</li></ol>');
    });

    it('keeps ordinary spaces as spaces', () => {
        const editor = makeEditor();

        editor.quill.insertText(0, 'a few words & more');

        expect(editor.value).not.toContain('&nbsp;');
        expect(editor.value).toContain('a few words &amp; more');
    });

    it('loads existing lists and headings through Quill', () => {
        const editor = makeEditor();
        const html = '<h3>Notes</h3><ul><li>alpha</li><li>beta</li></ul>';

        editor.value = html;

        const ops = editor.quill.getContents().ops;
        expect(ops.some(op => op.attributes?.list === 'bullet')).toBe(true);
        expect(ops.some(op => op.attributes?.header === 3)).toBe(true);
        expect(editor.value).toBe(html);
    });

    it("doesn't reload the editor when the value hasn't changed", () => {
        const editor = makeEditor();
        editor.value = '<p>Same</p>';
        const setContents = vi.spyOn(editor.quill, 'setContents');

        editor.value = '<p>Same</p>';

        expect(setContents).not.toHaveBeenCalled();
    });

    it('keeps working after loading a value through Alpine\'s reactive proxy', () => {
        // Alpine wraps component data (including the Quill instance) in a
        // reactive proxy. Loading through it must still give Quill nodes it
        // can find again, or every later edit throws and is lost.
        const element = document.createElement('div');
        document.body.appendChild(element);
        const editor = Alpine.reactive(Object.assign(richEditorFactory(), { $refs: { quill: element } }));
        editor.init();

        editor.value = '<p>Existing</p><ul><li>item</li></ul>';
        const quill = Alpine.raw(editor.quill);

        expect(quill.scroll.find(quill.root.firstChild)).not.toBeNull();

        quill.formatLine(0, 1, 'list', 'bullet');
        expect(editor.value).toContain('<ul><li>Existing</li><li>item</li></ul>');
    });

    it("doesn't focus the editor when loading a value", () => {
        const editor = makeEditor();

        editor.value = '<p>Loaded</p>';

        expect(editor.quill.hasFocus()).toBe(false);
    });
});

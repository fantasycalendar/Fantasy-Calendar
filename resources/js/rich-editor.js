import Quill from "quill"

// Quill's own markup (every list an <ol> with data-list) doesn't survive the
// server's HTML purifier, so descriptions are saved as semantic HTML. That
// output turns every space into &nbsp;, which would stop text from wrapping;
// a typed "&nbsp;" is escaped to "&amp;nbsp;", so this only touches spaces.
export function semanticHtml(quill) {
    return quill.getSemanticHTML().replaceAll('&nbsp;', ' ');
}

// Through Quill's HTML parser, so lists and headings from older editors load.
// Silently, and without moving the cursor (which would focus the editor).
export function loadHtml(quill, html) {
    quill.setContents(quill.clipboard.convert({ html: html ?? '' }), 'silent');
}

export default () => {
    // Kept out of Alpine's reactive data: Quill called through a reactive
    // proxy builds nodes it can't find again, and every later edit throws.
    let quill = null;

    return {
        _value: '',
        init() {
            quill = new Quill(this.$refs.quill, {
                theme: 'snow',
                placeholder: 'Compose an epic...',
            })

            // `value` is entangled with the parent's model via x-modelable, so it
            // must always match the editor contents: if it lags, a save drops the
            // latest keystrokes, or the stale value gets synced back over the model.
            quill.on('text-change', () => {
                this._value = semanticHtml(quill);
            })
        },
        // For tests. Through Alpine this comes back proxied, so component code
        // must use the `quill` variable above instead.
        get quill() {
            return quill;
        },
        get value() {
            return this._value;
        },
        set value(newVal) {
            if (newVal === this._value) {
                return;
            }

            loadHtml(quill, newVal);
            this._value = newVal;
        }
    };
}

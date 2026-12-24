import Quill from "quill";
import { loadHtml, semanticHtml } from "./rich-editor.js";
import { submit_new_comment, submit_delete_comment, get_event_comments } from "./calendar/calendar_ajax_functions";
import { clone } from "./calendar/calendar_functions";
import { notify } from "./calendar/page_functions";
import { resolveEventIndex } from "./calendar/event_index";
import { normalizeDescription } from "./calendar/event_change_detection";
import swal from "sweetalert2";
import axios from "axios";

// Empty editors produce markup with no text, e.g. "<p></p>" or "<p><br></p>".
const is_empty_comment = (content) => !/<img\b/i.test(content ?? "")
    && (content ?? "").replace(/<[^>]*>/g, "").trim() === "";

export default () => {
    // The comment editor is kept out of Alpine's reactive data: Quill called
    // through a reactive proxy builds nodes it can't find again, and every
    // later edit throws.
    let comment_editor = null;

    return {
        open: false,
        can_edit: false,
        era: false,
        user_can_comment: false,
        can_comment_on_event: false,
        loading_comments: true,
        editing_comment_content: '',
        new_comment_content: '',
        // For tests. Through Alpine this comes back proxied, so component code
        // must use `comment_editor` instead.
        get event_editor() {
            return comment_editor;
        },
        id: -1,
        db_id: false,
        data: {},
        comments: [],

        swal_content: {
            title: "Cancel comment?",
            text: "You haven't posted your comment yet, are you sure you want to continue?",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'OK',
        },

        view_event($event) {
            const store = this.$store.calendar;
            let event_index = $event.detail.era
                ? $event.detail.event_id
                : resolveEventIndex(store.events, $event.detail);

            this.id = event_index;
            this.era = $event.detail.era ?? false;
            this.epoch = $event.detail.epoch;

            const source = this.era ? store.static_data.eras[this.id] : store.events[this.id];

            // Opening the viewer with no event would crash on `this.data.*`.
            if (source === undefined) {
                return;
            }

            if (this.era) {
                this.data = clone(source);
            } else {
                this.data = clone(source);
                this.db_id = this.data.id !== undefined ? this.data.id : false;
            }
            if (this.data.description == "") {
                this.data.description = "<i>No description.</i>"
            }

            this.open = true;
            this.user_can_comment = store.perms.user_can_comment();
            this.can_comment_on_event = this.db_id !== false;
            this.can_edit = store.perms.can_modify_event(this.id);

            if (this.user_can_comment && this.can_comment_on_event) {
                this.new_comment_content = '';
            }

            if (this.db_id) {
                this.get_event_comments();
            } else {
                this.loading_comments = false;
            }
        },

        get_event_comments() {
            if (this.era) {
                return;
            }

            get_event_comments(this.db_id, function(comments) {
                if (comments) {
                    this.$dispatch('event-viewer-modal-load-comments', { comments: comments });
                }

                this.loading_comments = false;
            }.bind(this));
        },

        load_comments($event) {
            let comments = $event.detail.comments;
            this.comments = []
            for (let index in comments) {
                let comment = comments[index];
                this.comments.push({
                    index: index,
                    id: comment.id,
                    date: comment.date,
                    comment_owner: comment.comment_owner,
                    calendar_owner: comment.calendar_owner,
                    content: comment.content,
                    username: `${comment.username}${comment.comment_owner ? " (you)" : (comment.calendar_owner ? " (owner)" : "")}`,
                    editing: false,
                    can_delete: this.$store.calendar.perms.user_can_delete_comment(comment)
                })
            }
            this.loading_comments = false;
        },

        add_comment($event) {
            let comment = $event.detail.comment;
            this.comments.push({
                index: this.comments.length,
                id: comment.id,
                date: comment.date,
                comment_owner: comment.comment_owner,
                calendar_owner: comment.calendar_owner,
                content: comment.content,
                username: `${comment.username}${comment.comment_owner ? " (you)" : (comment.calendar_owner ? " (owner)" : "")}`,
                editing: false,
                editor: undefined,
                can_delete: true,
            })
        },

        submit_comment() {
            submit_new_comment(this.new_comment_content, this.db_id, function(comment) {
                this.$dispatch('event-viewer-modal-add-comment', { comment: comment });
            }.bind(this));

            this.new_comment_content = '';
        },

        start_edit_comment(comment) {
            this.cancel_edit_comment();
            comment.editing = true;

            comment_editor = new Quill(
                document.querySelector(`#comment-editor-${comment.index} > div`),
                {
                    theme: 'snow',
                    placeholder: 'Compose an epic...',
                },
            );

            loadHtml(comment_editor, comment.content);
            this.editing_comment_content = comment.content;

            comment_editor.on('text-change', () => {
                this.editing_comment_content = semanticHtml(comment_editor);
            })
        },

        submit_edit_comment(comment) {

            if (is_empty_comment(this.editing_comment_content)) {
                this.delete_comment(comment);

                return;
            }

            const content = this.editing_comment_content;

            // Only show the edit once it's saved; otherwise leave it open to retry.
            axios.patch(this.$store.calendar.apiurl + "/eventcomment/" + comment.id, { content })
                .then((result) => {
                    if (!result.data?.success) {
                        notify(result.data?.message || "Error editing comment.", "error");
                        return;
                    }

                    notify("Comment edited.", "success");
                    this.edit_comment_success(comment, content);
                })
                .catch((error) => notify(error));
        },

        edit_comment_success(comment, editing_comment_content) {
            comment.content = editing_comment_content;
            this.cancel_edit_comment();
        },

        cancel_edit_comment() {
            comment_editor = null;
            this.editing_comment_content = '';

            for (let entry in this.comments) {
                this.comments[entry].editing = false;
                document.querySelector(`#comment-editor-${this.comments[entry].index}`).innerHTML = "<div></div>";
            }
        },

        delete_comment(comment) {
            let index = this.comments.indexOf(comment);
            let event_viewer_ui = this;
            swal.fire({
                title: "Delete comment?",
                text: "Are you sure you want to delete this comment? This is irreversible.",
                icon: "warning",
                showCancelButton: true,
                confirmButtonColor: '#d33',
                cancelButtonColor: '#3085d6',
                confirmButtonText: 'OK',
            }).then((result) => {
                if (!result.dismiss) {
                    submit_delete_comment(comment.id, function() {
                        notify(
                            "Removed comment.",
                            "success"
                        );
                        event_viewer_ui.comments.splice(index, 1);
                    });
                }
            });
        },

        has_unsaved_comment() {
            if (!this.user_can_comment || !this.can_comment_on_event) {
                return false;
            }

            const editing = this.comments.find((comment) => comment.editing);
            const edit_changed = editing !== undefined
                && normalizeDescription(this.editing_comment_content) !== normalizeDescription(editing.content);

            return !is_empty_comment(this.new_comment_content) || edit_changed;
        },

        confirm_discarding_comment(then) {
            if (!this.has_unsaved_comment()) {
                then();
                return;
            }

            swal.fire(this.swal_content).then((result) => {
                if (!result.dismiss) {
                    then();
                }
            });
        },

        confirm_clone: function() {
            this.confirm_discarding_comment(() => this.dispatch_clone());
        },

        dispatch_clone() {
            this.$dispatch('event-editor-modal-clone-event', { event_id: this.id, epoch: this.epoch });
            this.close();
        },

        confirm_edit: function() {
            this.confirm_discarding_comment(() => this.dispatch_edit());
        },

        dispatch_edit: function() {
            if (this.era) {
                this.$dispatch('html-editor-modal-edit-html', { era_id: this.id });
            } else {
                this.$dispatch('event-editor-modal-edit-event', { event_id: this.id, epoch: this.epoch });
            }
            this.close();
        },

        confirm_close: function($event) {
            if ($event.target.closest('.ql-toolbar, .ql-container, .ql-picker-options')) return false;

            // Don't do anything if a swal is open.
            if (swal.isVisible()) {
                return false;
            }

            this.confirm_discarding_comment(() => this.close());
        },

        close() {
            this.open = false;
            this.era = false;
            this.id = -1;
            this.db_id = false;
            this.data = {};
            this.comments = [];
            this.loading_comments = true;
        }
    };
}

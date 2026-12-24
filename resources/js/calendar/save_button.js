import { _update_dynamic, SaveCancelled, update_all, update_dynamic, update_name } from "./calendar_ajax_functions.js";
import { notify } from "./page_functions";
import _ from "lodash";

function withoutSyntheticIds(value) {
    if (Array.isArray(value)) {
        return value.map(withoutSyntheticIds);
    }

    if (value !== null && typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value)
                .filter(([key]) => key !== '_id')
                .map(([key, item]) => [key, withoutSyntheticIds(item)])
        );
    }

    return value;
}

export default () => ({

    timeout: false,
    saving: false,
    save_status: "",
    has_changes: false,
    errors: {},
    prev_calendar_data: {},

    // Technically duplicated from the calendar error modal, but both do need to know about this
    addErrors($event) {
        this.errors[$event.detail.key] = $event.detail.errors;
    },

    removeErrors($event) {
        if (this.errors[$event.detail.key]) {
            delete this.errors[$event.detail.key];
        }
    },

    getErrors() {
        return [].concat(...Object.values(this.errors));
    },

    // The editor sections stamp synthetic `_id`s onto static_data list items
    // after the snapshot is taken (calendars saved before they existed have
    // none), so they're left out of every comparison.
    cloneCalendarData(calendar) {
        return {
            calendar_name: _.cloneDeep(calendar.calendar_name),
            dynamic_data: _.cloneDeep(calendar.dynamic_data),
            static_data: withoutSyntheticIds(calendar.static_data),
            events: _.cloneDeep(calendar.events),
            event_categories: _.cloneDeep(calendar.event_categories),
            advancement: _.cloneDeep(calendar.advancement)
        }
    },

    calendarLoaded($event) {
        this.prev_calendar_data = this.cloneCalendarData($event.detail);
    },

    calendarUpdated() {
        let newData = this.cloneCalendarData(this.$store.calendar);
        this.has_changes = !_.isEqual(this.prev_calendar_data, newData);
    },

    // The store's date was just loaded from the server, so it counts as saved.
    dynamicDataSynced() {
        this.prev_calendar_data.dynamic_data = _.cloneDeep(this.$store.calendar.dynamic_data);
        this.calendarUpdated();
    },

    leaving_allowed: false,

    // For when the page navigates away on purpose, e.g. after deleting the calendar.
    allowLeaving() {
        this.leaving_allowed = true;
    },

    confirmLeave(event) {
        if (!this.has_changes || this.leaving_allowed) {
            return;
        }

        event.preventDefault();
        event.returnValue = '';
    },

    get text() {
        if (this.save_status) {
            switch (this.save_status) {
                case "saving":
                    return "Saving...";
                case "success":
                    return "Saved!";
                case "error":
                    return "Failed to save!";
            }
        }
        if (this.has_changes && !this.getErrors().length) {
            return "Save Calendar";
        }
        if (!this.has_changes && !this.getErrors().length) {
            return "No changes to save";
        }
        return "Calendar has errors";
    },

    get warning() {
        return this.getErrors().length > 0;
    },

    get disabled() {
        return this.save_status == "saving"
            || !this.has_changes
            || this.getErrors().length > 0;
    },

    async save() {
        if (this.timeout) {
            clearTimeout(this.timeout);
        }

        let updateMethod;
        let updateParams = [];

        let staticChanged = !_.isEqual(this.prev_calendar_data.static_data, withoutSyntheticIds(this.$store.calendar.static_data));
        let dynamicDataChanged = !_.isEqual(this.prev_calendar_data.dynamic_data, this.$store.calendar.dynamic_data);
        let nameChanged = this.prev_calendar_data.calendar_name !== this.$store.calendar.calendar_name;

        if (dynamicDataChanged && !staticChanged && !nameChanged) {
            updateMethod = _update_dynamic;
            updateParams = [this.$store.calendar.hash];
        } else if (nameChanged && !staticChanged && !dynamicDataChanged) {
            updateMethod = update_name;
        } else {
            updateMethod = update_all;
        }

        this.save_status = "saving";

        return updateMethod(...updateParams)
            .then(() => {
                this.save_status = "success";
                notify("Successfully saved calendar!", "success");
            })
            .catch((error) => {
                if (error instanceof SaveCancelled) {
                    this.save_status = "";
                    return;
                }
                this.save_status = "error";
                notify(error);
            })
            .finally(() => {
                if (this.save_status === "success") {
                    this.has_changes = false;
                    this.prev_calendar_data = this.cloneCalendarData(this.$store.calendar);
                }
                if (this.save_status) {
                    this.timeout = setTimeout(() => this.save_status = "", 4000);
                }
            })
    }
})

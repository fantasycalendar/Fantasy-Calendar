import Alpine from 'alpinejs';
import { slugify } from "./calendar_functions.js";
import swal from 'sweetalert2';

// Helpers that need the page: the calendar store, window, swal. Kept out of
// calendar_functions.js, which the event-testing web worker also loads.
function calendarStore() { return Alpine.store('calendar'); }

function updateClipboard(newClip) {
    navigator.clipboard.writeText(newClip).then(
        () => {
            /* clipboard successfully set */
        },
        () => {
            /* clipboard write failed */
        },
    );
}

export function valid_preview_date(year, timespan, day) {

    const store = calendarStore();

    if (!store.static_data.settings.allow_view) {
        return false;
    }

    if (store.static_data.settings.only_reveal_today) {

        if (year > store.dynamic_data.year) {
            return false;
        }

        if (year === store.dynamic_data.year) {
            if (timespan > store.dynamic_data.timespan) {
                return false;
            }

            if (timespan === store.dynamic_data.timespan && day > store.dynamic_data.day) {
                return false;
            }
        }

    } else if (store.static_data.settings.only_backwards) {

        if (!store.static_data.settings.show_current_month && year > store.dynamic_data.year) {
            return false;
        }

        if (year >= store.dynamic_data.year) {
            if (timespan > store.dynamic_data.timespan) {
                return false;
            }
            if (timespan === store.dynamic_data.timespan && day > store.dynamic_data.day) {
                return false;
            }
        }
    }

    return true;

}

export function linked_popup() {
    var html = [];
    html.push("<p>As you've noticed, some options are missing. Nothing is broken! We promise. This calendar just has its date <strong>linked with another.</strong></p>");
    html.push("<p>Things like month lengths, weekdays, leap days, hours, minutes, and eras are structural to a calendar, and changing them while two calendars are linked would be like changing the wheels on a moving car.</p>");
    html.push("<p>To change this calendar's structure, simply unlink it from any other calendar(s).</p>");

    swal.fire({
        title: "Linked Calendar",
        html: html.join(''),
        icon: "info"
    });
}

export function get_category(search) {
    const event_categories = calendarStore().event_categories;
    if (event_categories.length === 0) {
        return { id: -1 };
    }

    let results = [];

    if (isNaN(search)) {
        results = event_categories.filter(function(element) {
            return slugify(element.name) === search;
        });
    } else {
        // Ids are numbers from the database but strings when they come from
        // a select, e.g. an era's event category.
        results = event_categories.filter(function(element) {
            return String(element.id) === String(search);
        });
    }

    if (results.length < 1) {
        return { id: -1 };
    }

    return results[0];
}

export function copy_link(epoch_data, hide_copy_warning = false) {
    let year = epoch_data.year;
    let timespan = epoch_data.timespan_number;
    let day = epoch_data.day;

    let link = `${window.location.origin}/calendars/${calendarStore().hash}?year=${year}&month=${timespan}&day=${day}`;

    navigator.permissions.query({ name: "clipboard-write" })
        .then((result) => {
            if (result.state === "granted" || result.state === "prompt") {
                updateClipboard(link);
                if (hide_copy_warning) {
                    notify(
                        "Quick reminder: The copied date will not be visible to\nguests or players due to your calendar's settings.",
                        "warn"
                    );
                } else {
                    notify(
                        "Copied to clipboard!",
                        "success"
                    );
                }
            } else {
                notify("Failed to copy to clipboard. Please allow the browser to access your clipboard.", "error");
            }
        });
}

export function notify(name, type) {
    if (name instanceof Error) {
        console.error(name);
        name = name.response?.data?.message ?? name.message ?? "An unexpected error occurred";
        type = type ?? "error";
    }
    if (type === "error") {
        console.error("Notification:", name);
    }
    window.dispatchEvent(new CustomEvent('notify', {
        detail: {
            content: name,
            type,
        }
    }));
}

import _ from "lodash";

import {
    avg_month_length,
    avg_year_length,
    convert_year,
    date_manager,
    does_day_appear,
    does_timespan_appear,
    evaluate_calendar_start,
    execution_time,
    fract,
    get_current_era,
    get_days_in_timespan,
    get_timespans_in_year,
    precisionRound
} from "./calendar/calendar_functions.js";

import { render_data_generator } from './render-data-generator.js';
import { calendar_data_generator } from './calendar/calendar_workers.js';
import { normalizeStaticDataNumbers } from './calendar/static_data_numbers.js';
import { preset_data } from "./calendar/calendar_variables.js";

export default class Calendar {

    debounced_update = false;
    storedChanges = {};

    current_date_manager = false;
    selected_date_manager = false;

    // Calendar data
    perms = null;
    calendar_name = null;
    static_data = null;
    dynamic_data = null;
    preview_date = null;
    events = null;
    _event_categories = null;
    hash = null;
    calendar_id = null;
    advancement = null;
    evaluated_static_data = null;

    // Calendar metadata
    is_linked = false;
    has_parent = false;
    parent_hash = null;
    parent_offset = null;
    last_static_change = null;
    last_dynamic_change = null;
    dark_theme = false;
    baseurl = null;
    apiurl = null;

    /**
     * Bulk-set all calendar properties from a data object.
     */
    initialize(data) {
        if ('perms' in data) { this.perms = data.perms; }
        if ('calendar_name' in data) { this.calendar_name = data.calendar_name; }
        if ('static_data' in data) { this.static_data = normalizeStaticDataNumbers(data.static_data); }
        if ('dynamic_data' in data) { this.dynamic_data = data.dynamic_data; }
        if ('preview_date' in data) { this.preview_date = data.preview_date; }
        if ('events' in data) { this.events = data.events; }
        if ('event_categories' in data) { this._event_categories = data.event_categories; }
        if ('hash' in data) { this.hash = data.hash; }
        if ('calendar_id' in data) { this.calendar_id = data.calendar_id; }
        if ('advancement' in data) { this.advancement = data.advancement; }
        if ('evaluated_static_data' in data) { this.evaluated_static_data = data.evaluated_static_data; }

        if ('is_linked' in data) { this.is_linked = data.is_linked; }
        if ('has_parent' in data) { this.has_parent = data.has_parent; }
        if ('parent_hash' in data) { this.parent_hash = data.parent_hash; }
        if ('parent_offset' in data) { this.parent_offset = data.parent_offset; }
        if ('last_static_change' in data) { this.last_static_change = data.last_static_change; }
        if ('last_dynamic_change' in data) { this.last_dynamic_change = data.last_dynamic_change; }
        if ('dark_theme' in data) { this.dark_theme = data.dark_theme; }
        if ('baseurl' in data) { this.baseurl = data.baseurl; }
        else { this.baseurl = document.querySelector('meta[name="base-url"]')?.content ?? ''; }
        if ('apiurl' in data) { this.apiurl = data.apiurl; }
        else { this.apiurl = document.querySelector('meta[name="api-url"]')?.content ?? ''; }
    }

    setup() {
        this.current_date_manager = new date_manager(this.static_data, this.dynamic_data.year, this.dynamic_data.timespan, this.dynamic_data.day);
        this.selected_date_manager = new date_manager(this.static_data, this.preview_date.year, this.preview_date.timespan, this.preview_date.day);
    }

    /**
     * `replace` swaps in whole objects (a preset or imported calendar) instead
     * of merging them into the current ones. Pending changes are applied first
     * so they can't be merged into the replacement afterwards.
     */
    debounceUpdate(incomingChanges, { replace = false } = {}) {
        if (!this.debounced_update) {
            this.debounced_update = _.debounce(this.update.bind(this), 10);
        }

        if (replace) {
            this.debounced_update.flush();
            this.update(incomingChanges, { replace: true });
            return;
        }

        this.debounced_update(_.merge(this.storedChanges, incomingChanges));
    }

    // A date that changed on the server (e.g. pushed down from a parent
    // calendar). Applied immediately, after any pending edits.
    apply_server_dynamic_data(dynamic_data) {
        if (this.debounced_update) {
            this.debounced_update.flush();
        }
        this.update({ dynamic_data });
    }

    update(incomingChanges, { replace = false } = {}) {

        this.storedChanges = {};

        // A change under any of these keys triggers a full rebuild_calendar():
        // the year's epoch data, seasons and weather, and every event's
        // evaluation are all regenerated before re-rendering. Several of these
        // don't need all of that (e.g. category colors or `hide_events` only
        // need a re-render, and event edits don't change the epoch data), so
        // splitting this into cheaper tiers would be a worthwhile speed-up.
        let rerenderKeys = [
            "static_data.year_data",
            "static_data.eras",
            "static_data.seasons",
            "static_data.moons",
            "static_data.settings",
            "static_data.cycles",
            "static_data.clock",
            "event_categories",
            "events",
            "dynamic_data.location",
            "dynamic_data.custom_location",
        ];

        let incomingKeys = Object.keys(incomingChanges);

        let previous_location = this.dynamic_data.location;

        let structureChanged = rerenderKeys.some(key => {
            return incomingKeys.some(incomingKey => incomingKey.startsWith(key));
        });

        let selectedDateChanged = incomingKeys.some(incomingKey => incomingKey.startsWith("preview_date"));

        let prev_dynamic_data = _.cloneDeep(this.dynamic_data);
        let prev_preview_date = _.cloneDeep(this.preview_date);

        for (const [key, value] of Object.entries(incomingChanges)) {
            let original_value = _.cloneDeep(_.get(this, key));
            // Using cloneDeep to avoid JS "everything is a reference" issues
            let new_value = _.cloneDeep(value);

            // Note 1: Arrays are 'object'
            // Note 2: _.merge([{id: 1}, {id: 2}], [{id:1}])
            //      >> [{id: 1}, {id: 2}]
            //
            // Ergo: This check allows deleting items from arrays
            if (!replace && !Array.isArray(value) && typeof value === 'object') {
                new_value = _.merge(original_value, new_value);
            }

            _.set(this, key, new_value);
        }

        if (incomingKeys.some(key => key.startsWith('static_data'))) {
            normalizeStaticDataNumbers(this.static_data);
        }

        if (!this.is_calendar_valid) {
            this.dispatch('calendar-updated');
            return;
        }

        if (!this.current_date_manager || !this.selected_date_manager) {
            this.setup();
        }

        let current_location = this.dynamic_data.location;
        if (current_location !== previous_location && this.static_data.clock.enabled) {
            const curr_timezone = this.get_location_data(current_location)?.settings?.timezone;
            const prev_timezone = this.get_location_data(previous_location)?.settings?.timezone;
            if (curr_timezone || prev_timezone) {
                let adjusted_timezone_date = this.get_adjusted_date(this.dynamic_data, {
                    hours: (curr_timezone?.hour ?? 0) - (prev_timezone?.hour ?? 0),
                    minutes: (curr_timezone?.minute ?? 0) - (prev_timezone?.minute ?? 0),
                })
                this.dynamic_data.year = adjusted_timezone_date.year;
                this.dynamic_data.timespan = adjusted_timezone_date.month;
                this.dynamic_data.day = adjusted_timezone_date.day;
                this.dynamic_data.hour = adjusted_timezone_date.hour;
                this.dynamic_data.minute = adjusted_timezone_date.minute;
            }
        }

        let reconciled_current_date = this.current_date_manager.reconcileCalendarChange(this.static_data, this.dynamic_data);
        this.dynamic_data.year = reconciled_current_date.year;
        this.dynamic_data.timespan = reconciled_current_date.timespan;
        this.dynamic_data.day = reconciled_current_date.day;
        this.dynamic_data.epoch = reconciled_current_date.epoch;
        this.dynamic_data.current_era = get_current_era(this.static_data, reconciled_current_date.epoch);

        structureChanged = structureChanged || reconciled_current_date.rebuild;

        let dateChanged = reconciled_current_date.year !== prev_dynamic_data.year || reconciled_current_date.timespan !== prev_dynamic_data.timespan || reconciled_current_date.day !== prev_dynamic_data.day;

        if (this.preview_date.follow && (!selectedDateChanged || !prev_preview_date.follow)) {
            this.preview_date.year = reconciled_current_date.year;
            this.preview_date.timespan = reconciled_current_date.timespan;
            this.preview_date.day = reconciled_current_date.day;
            this.preview_date.epoch = reconciled_current_date.epoch;
            let reconciled_selected_date = this.selected_date_manager.reconcileCalendarChange(this.static_data, this.preview_date);
            structureChanged = structureChanged || reconciled_selected_date.rebuild;
            dateChanged = dateChanged || !prev_preview_date.follow || reconciled_current_date.year !== prev_preview_date.year || reconciled_current_date.timespan !== prev_preview_date.timespan || reconciled_current_date.day !== prev_preview_date.day;
        } else if (!this.preview_date.follow) {
            let reconciled_selected_date = this.selected_date_manager.reconcileCalendarChange(this.static_data, this.preview_date);
            this.preview_date.year = reconciled_selected_date.year;
            this.preview_date.timespan = reconciled_selected_date.timespan;
            this.preview_date.day = reconciled_selected_date.day;
            this.preview_date.epoch = reconciled_selected_date.epoch;
            this.preview_date.current_era = get_current_era(this.static_data, reconciled_selected_date.epoch);
            structureChanged = structureChanged || reconciled_selected_date.rebuild;
            dateChanged = dateChanged || prev_preview_date.follow || reconciled_selected_date.year !== prev_preview_date.year || reconciled_selected_date.timespan !== prev_preview_date.timespan || reconciled_selected_date.day !== prev_preview_date.day;
        }

        // First of many rules, I'm sure.
        this.static_data.year_data.overflow = this.static_data.year_data.overflow
            && !this.static_data.year_data.leap_days.some(leapDay => leapDay.adds_week_day)
            && !this.static_data.year_data.timespans.some(month => month?.week?.length);

        document.title = this.calendar_name + " - Fantasy Calendar";


        if (structureChanged) {
            this.rebuild_calendar()
        } else if (dateChanged) {
            this.update_epochs()
        }

        this.dispatch('calendar-updated');
    }

    get is_calendar_valid() {
        return this.static_data.year_data.global_week.length && this.static_data.year_data.timespans.length;
    }

    rebuild_calendar() {
        execution_time.start("Rebuilding calendar...")
        return calendar_data_generator.run({
            static_data: this.static_data,
            dynamic_data: this.active_date,
            owner: this.perms.player_at_least('co-owner'),
            events: this.events,
            event_categories: this.event_categories
        }).then(calendar_data => {
            execution_time.end("Rebuilding calendar took:")
            this.evaluated_static_data = calendar_data;
            this.render_calendar(calendar_data);
        }).catch(error => {
            this.dispatch("notify", {
                content: error?.errors?.join(' ') ?? error?.message ?? String(error),
                type: "error"
            });
        });
    }

    render_calendar(calendar_data) {
        if (!calendar_data) calendar_data = this.evaluated_static_data;
        execution_time.start("Rendering calendar...")
        return render_data_generator.create_render_data(calendar_data).then((result) => {
            this.dispatch('render-data-change', result);
        }).catch((err) => {
            this.dispatch("notify", {
                content: err?.message ?? String(err),
                type: "error"
            });
        });
    }

    update_epochs() {
        this.dispatch('update-epochs', {
            current_epoch: this.dynamic_data.epoch,
            preview_epoch: this.active_date.epoch
        });
    }

    // "Broker" methods: convenience wrappers around the calendar_functions
    // helpers, bound to this calendar's static_data.
    //
    // They take DISPLAY years (what users see, and what dynamic_data and
    // preview_date hold) and convert_year() them before delegating, since the
    // helpers expect 0-based years. Calendars without a year zero skip 0 when
    // displayed, so passing a 0-based year here would be off by one.
    evaluate_calendar_start(year, month = false, day = false, debug = false) {
        return evaluate_calendar_start(this.static_data, convert_year(this.static_data, year), month, day, debug);
    }

    get_timespans_in_year(year, inclusive = true) {
        return get_timespans_in_year(this.static_data, convert_year(this.static_data, year), inclusive);
    }

    get_timespans_in_year_as_select_options(year, inclusive = true) {
        return get_timespans_in_year(this.static_data, convert_year(this.static_data, year), inclusive)
            .map(({ result, reason }, index) => ({
                name: this.static_data.year_data.timespans[index].name + (!result ? ` (${reason})` : ""),
                disabled: !result
            }));
    }

    does_timespan_appear(year, timespan) {
        return does_timespan_appear(this.static_data, convert_year(this.static_data, year), timespan);
    }

    get_days_in_timespan_in_year(year, timespan) {
        return get_days_in_timespan(this.static_data, convert_year(this.static_data, year), timespan);
    }

    get_days_in_timespan_in_year_as_select_options(year, timespan) {
        return this.get_days_in_timespan_in_year(year, timespan)
            .map((day, index) => `Day ${index + 1}` + (day.text ? ` - ${day.text}` : ""));
    }

    does_day_appear(year, timespan, day) {
        return does_day_appear(this.static_data, convert_year(this.static_data, year), timespan, day);
    }

    get_location_data(location) {
        let location_data = this.static_data.seasons.locations[location];
        if (!location_data) {
            let preset_locations = Object.values(preset_data.locations[this.static_data.seasons.data.length]);
            location_data = preset_locations.find(preset_location => preset_location.name === location);
        }
        return location_data;
    }

    // Transforms locations and presets into this format, for use in a drop-down:
    // {
    //  "Custom": [
    //      {
    //          "key": "0-custom",
    //          "name": "Custom location 1"
    //      }
    //  ],
    //  "Preset": [
    //      {
    //          "key": "0-preset",
    //          "name": "Cool and Rainy"
    //      }
    //  ]
    // }
    get_location_select_options() {
        let options = {};

        if (this.location_count) {
            options.Custom = (this.static_data.seasons.locations)
                .map((location, index) => Object.assign({}, location, { key: index + "-custom" }));
        }

        if (this.can_use_preset_locations) {
            options.Presets = preset_data.locations.valuesForSeasonCount(this.season_count)
                .map((location, index) => Object.assign({}, location, { key: index + "-preset" }));
        }

        return options;
    }

    get_location_select_value() {
        let location_list = this.dynamic_data.custom_location
            ? this.static_data.seasons.locations
            : preset_data.locations.valuesForSeasonCount(this.season_count);

        let current_location_index = isNaN(this.dynamic_data.location)
            ? location_list.findIndex(location => location.name === this.dynamic_data.location)
            : this.dynamic_data.location;

        return this.dynamic_data.custom_location
            ? current_location_index + "-custom"
            : current_location_index + "-preset";
    }

    // Given strings like '2-preset' or '4-custom'
    set_current_location(location_string) {
        let [location, type] = location_string.split("-");

        this.update({
            'dynamic_data.location': location,
            'dynamic_data.custom_location': type === "custom",
        });
    }

    set_view_as_guest(guest) {
        this.perms.owner = !guest;
        this.rebuild_calendar();
    }

    get_adjusted_date(date, { years = 0, months = 0, days = 0, hours = 0, minutes = 0 } = {}) {
        let extra_days = 0;
        let hour = date.hour;
        let minute = date.minute;

        if (this.static_data.clock.enabled && (hours || minutes)) {
            let extra_hours = (hours ?? 0) + ((date.minute + (minutes ?? 0)) / this.static_data.clock.minutes);
            extra_days = (extra_hours + date.hour) / this.static_data.clock.hours;

            hour = precisionRound(fract(extra_days) * this.static_data.clock.hours, 4);
            minute = Math.floor(fract(hour) * this.static_data.clock.minutes);

            extra_days = Math.floor(extra_days);
            hour = Math.floor(hour);

            days += extra_days;
        }

        let { adjusted_year, timespan, day } = new date_manager(
            this.static_data,
            date.year,
            date.timespan,
            date.day,
        )
            .adjust_years(years)
            .adjust_months(months)
            .adjust_days(days);

        return { year: adjusted_year, month: timespan, day, hour, minute };
    }

    adjust_selected_date({ years = 0, months = 0, days = 0, hours = 0, minutes = 0 } = {}) {
        this.set_selected_date({
            ...this.get_adjusted_date(this.preview_date, { years, months, days, hours, minutes }),
            follow: false
        });
    }

    set_selected_date({
        year = this.preview_date.year,
        month = this.preview_date.timespan,
        day = this.preview_date.day,
        follow = this.preview_date.follow
    } = {}) {
        const newPreviewDate = date_manager.reconcileDateChange(
            this.static_data,
            this.preview_date,
            { year, timespan: month, day }
        )

        newPreviewDate.follow = follow;

        this.dispatch('calendar-updating', {
            calendar: {
                preview_date: {
                    ...this.preview_date,
                    ...newPreviewDate
                }
            }
        })
    }

    set_selected_date_active(active) {
        let date = this.preview_date;
        if (!active) {
            date = this.dynamic_data;
        }
        this.dispatch('calendar-updating', {
            calendar: {
                preview_date: {
                    ...date,
                    follow: !active
                }
            }
        })
    }

    set_selected_day(day) {
        this.set_selected_date({ day });
    }

    set_selected_month(month) {
        this.set_selected_date({ month });
    }

    set_selected_year(year) {
        this.set_selected_date({ year });
    }

    decrement_selected_day(follow) {
        this.set_selected_date({ day: this.preview_date.day - 1, follow: follow ?? this.preview_date.follow });
    };

    decrement_selected_month(follow) {
        this.set_selected_date({ month: this.preview_date.timespan - 1, follow: follow ?? this.preview_date.follow });
    };

    // Years step through get_adjusted_date, which skips year 0 on calendars
    // that don't have one; display year 1 - 1 = 0 would be year 1 again.
    decrement_selected_year(follow) {
        this.set_selected_date({
            ...this.get_adjusted_date(this.preview_date, { years: -1 }),
            follow: follow ?? this.preview_date.follow
        });
    };

    increment_selected_day(follow) {
        this.set_selected_date({ day: this.preview_date.day + 1, follow: follow ?? this.preview_date.follow });
    };

    increment_selected_month(follow) {
        this.set_selected_date({ month: this.preview_date.timespan + 1, follow: follow ?? this.preview_date.follow });
    };

    increment_selected_year(follow) {
        this.set_selected_date({
            ...this.get_adjusted_date(this.preview_date, { years: 1 }),
            follow: follow ?? this.preview_date.follow
        });
    };

    set_current_minute(minute) {
        this.set_current_date({
            minute: Math.max(0, Math.min(minute, this.static_data.clock.minutes - 1))
        });
    }

    set_current_hour(hour) {
        this.set_current_date({
            hour: Math.max(0, Math.min(hour, this.static_data.clock.hours - 1))
        });
    }

    set_current_day(day) {
        this.set_current_date({ day });
    }

    set_current_month(month) {
        this.set_current_date({ month });
    }

    set_current_year(year) {
        this.set_current_date({ year });
    }

    decrement_current_minute() {
        this.set_current_date({ minute: this.dynamic_data.minute - 30 });
    };

    decrement_current_hour() {
        this.set_current_date({ hour: this.dynamic_data.hour - 1 });
    };

    decrement_current_day() {
        this.set_current_date({ day: this.dynamic_data.day - 1 });
    };

    decrement_current_month() {
        this.set_current_date({ month: this.dynamic_data.timespan - 1 });
    };

    decrement_current_year() {
        this.adjust_current_date({ years: -1 });
    };

    increment_current_minute() {
        this.set_current_date({ minute: this.dynamic_data.minute + 30 });
    };

    increment_current_hour() {
        this.set_current_date({ hour: this.dynamic_data.hour + 1 });
    };

    increment_current_day() {
        this.set_current_date({ day: this.dynamic_data.day + 1 });
    };

    increment_current_month() {
        this.set_current_date({ month: this.dynamic_data.timespan + 1 });
    };

    increment_current_year() {
        this.adjust_current_date({ years: 1 });
    };

    adjust_current_date({ years = 0, months = 0, days = 0, hours = 0, minutes = 0 } = {}) {
        this.set_current_date(this.get_adjusted_date(this.dynamic_data, { years, months, days, hours, minutes }));
    }

    set_current_date({
        year = this.dynamic_data.year,
        month = this.dynamic_data.timespan,
        day = this.dynamic_data.day,
        hour = this.dynamic_data.hour,
        minute = this.dynamic_data.minute,
    } = {}) {
        if (minute >= this.static_data.clock.minutes) {
            hour += 1;
            minute = minute - this.static_data.clock.minutes;
        } else if (minute < 0) {
            hour -= 1;
            minute = this.static_data.clock.minutes + minute;
        }

        if (hour >= this.static_data.clock.hours) {
            day += 1;
            hour = hour - this.static_data.clock.hours;
        } else if (hour < 0) {
            day -= 1;
            hour = this.static_data.clock.hours + hour;
        }

        const newDynamicData = date_manager.reconcileDateChange(
            this.static_data,
            this.dynamic_data,
            { year, timespan: month, day }
        )

        newDynamicData.hour = hour;
        newDynamicData.minute = minute;

        this.dispatch('calendar-updating', {
            calendar: {
                dynamic_data: newDynamicData
            }
        })
    }

    // Helpers
    api_url(urlstring = "") {
        return this.apiurl + urlstring.replace(":hash", this.hash);
    }

    base_url(urlstring = "") {
        return urlstring.replace(":hash", this.hash);
    }

    setting(name, givenDefault = null) {
        return this.static_data.settings[name] ?? givenDefault;
    }

    find_event_category(category_id) {
        return this.event_categories.find(category => category.id == category_id) ?? null;
    }

    // event_categories setter retains side-effect logic: syncs category
    // settings onto events and resets orphaned category IDs.
    set event_categories(value) {
        this._event_categories = value;

        this._event_categories
            .forEach(category => {
                this.events
                    .filter(event => event.event_category_id === category.id)
                    .forEach(event => {
                        event.settings = {
                            ...event.settings,
                            ...category.event_settings,
                        };
                    })
            });

        this.events.forEach(event => {
            if (!this._event_categories.some(category => category.id === event.event_category_id)) {
                event.event_category_id = -1;
            }
        });
    }

    // Computed getters
    get active_date() {
        return this.preview_date.follow ? this.dynamic_data : this.preview_date;
    }

    get event_categories() {
        return this._event_categories;
    }

    get id() {
        return this.calendar_id;
    }

    get average_year_length() {
        return avg_year_length(this.static_data.year_data.timespans, this.static_data.year_data.leap_days);
    }

    get average_month_length() {
        return avg_month_length(this.static_data.year_data.timespans, this.static_data.year_data.leap_days);
    }

    get default_event_category() {
        return this.find_event_category(this.setting('default_category', -1));
    }

    get season_count() {
        return this.static_data.seasons.data.length;
    }

    get location_count() {
        return this.static_data.seasons.locations.length;
    }

    get can_use_preset_locations() {
        return (this.static_data.seasons.data.length === 2 || this.static_data.seasons.data.length === 4)
            && this.static_data.seasons.global_settings.enable_weather;
    }

    get preset_locations() {
        return this.can_use_preset_locations
            ? preset_data.locations.valuesForSeasonCount(this.season_count)
            : [];
    }

    dispatch(name, detail) {
        window.dispatchEvent(new CustomEvent(name, { detail }));
    }
}

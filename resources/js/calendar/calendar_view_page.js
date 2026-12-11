import _ from "lodash";
import { update_dynamic, get_dynamic_data, check_last_change } from "./calendar_ajax_functions.js";
import { bind_calendar_events, registerMousemoveCallback } from './calendar_manager.js';
import { valid_preview_date } from "./page_functions.js";
import Perms from "../perms.js";

export default (calendar_structure) => ({
    last_mouse_move: false,
    poll_timer: false,
    poll_generation: 0,
    instapoll: false,
    new_dynamic_change: false,
    _applying_server_update: false,
    _saved_dynamic_data: null,

    location_select_value: null,
    location_select_options: {},

    init() {
        let preview_date = _.cloneDeep(calendar_structure.dynamic_data);
        preview_date.follow = true;
        const store = this.$store.calendar;

        store.initialize({
            perms: new Perms(
                calendar_structure.userId,
                calendar_structure.owned,
                calendar_structure.paymentLevel,
                calendar_structure.userRole
            ),
            calendar_name: calendar_structure.calendar_name,
            static_data: calendar_structure.static_data,
            dynamic_data: calendar_structure.dynamic_data,
            events: calendar_structure.events,
            event_categories: calendar_structure.event_categories,
            hash: calendar_structure.hash,
            calendar_id: calendar_structure.calendar_id,
            preview_date: preview_date,
            advancement: {
                advancement_enabled: !!calendar_structure.advancement_enabled,
                advancement_real_rate: calendar_structure.advancement_real_rate,
                advancement_real_rate_unit: calendar_structure.advancement_real_rate_unit,
                advancement_rate: calendar_structure.advancement_rate,
                advancement_rate_unit: calendar_structure.advancement_rate_unit,
                advancement_webhook_url: calendar_structure.advancement_webhook_url,
                advancement_timezone: calendar_structure.advancement_timezone
            },
            evaluated_static_data: {},
            is_linked: calendar_structure.is_linked,
            has_parent: calendar_structure.has_parent,
            parent_hash: calendar_structure.parent_hash,
            parent_offset: calendar_structure.parent_offset,
            last_static_change: new Date(calendar_structure.last_static_change),
            last_dynamic_change: new Date(calendar_structure.last_dynamic_change),
            dark_theme: calendar_structure.dark_theme
        });

        store.setup();
        this.remember_saved_dynamic_data();
        store.rebuild_calendar();

        bind_calendar_events();

        // Every calendar's date can change elsewhere (the owner, real-time
        // advancement, a parent calendar), so the view page always polls.
        this.last_mouse_move = Date.now();
        this.poll_timer = setTimeout(this.check_dates.bind(this), 5000);
        this.instapoll = false;

        window.addEventListener('focus', () => {
            this.check_dates();
        });

        registerMousemoveCallback('view_update', () => {
            this.last_mouse_move = Date.now();
            if (this.instapoll) {
                this.instapoll = false;
                this.check_dates();
            }
        })

        this.evaluate_queryString();

        this.$nextTick(
            () => {
                this.location_select_options = store.get_location_select_options();
                this.location_select_value = store.get_location_select_value();

                this.$dispatch('calendar-loaded', {
                    hash: store.hash,
                    userId: calendar_structure.userId,
                    calendar_name: store.calendar_name,
                    calendar_id: store.calendar_id,
                    static_data: store.static_data,
                    dynamic_data: store.dynamic_data,
                    is_linked: store.is_linked,
                    has_parent: store.has_parent,
                    parent_hash: store.parent_hash,
                    parent_offset: store.parent_offset,
                    events: store.events,
                    event_categories: store.event_categories,
                    last_static_change: store.last_static_change,
                    last_dynamic_change: store.last_dynamic_change,
                    advancement: store.advancement
                })
            }
        );

        this.$dispatch("events-changed");
    },

    // Only one polling loop may run at a time. check_dates() is called from the
    // timer, on window focus and on mouse move, so each call cancels the pending
    // timer and claims a new generation. A request from an older generation
    // finishes without applying its result or scheduling another poll.
    check_dates() {
        const store = this.$store.calendar;
        clearTimeout(this.poll_timer);
        const generation = ++this.poll_generation;
        if ((document.hasFocus() && (Date.now() - this.last_mouse_move) < 10000) || store.advancement.advancement_enabled) {
            this.instapoll = false;
            check_last_change(store.hash).then((result) => {
                if (generation !== this.poll_generation) {
                    return;
                }
                this.new_dynamic_change = new Date(result.data.last_dynamic_change)
                if (this.new_dynamic_change > store.last_dynamic_change) {
                    store.last_dynamic_change = this.new_dynamic_change
                    return get_dynamic_data(store.hash)
                        .then((result) => {
                            this._applying_server_update = true;
                            this.$dispatch("calendar-updating", {
                                calendar: {
                                    dynamic_data: result.data.dynamic_data
                                }
                            });
                        });
                }
            }).catch(() => {}).finally(() => {
                if (generation === this.poll_generation) {
                    this.poll_timer = setTimeout(this.check_dates.bind(this), 5000);
                }
            });
        } else {
            this.instapoll = true;
        }

    },

    rebuild_calendar() {
        this.$store.calendar.rebuild_calendar();
    },

    render_calendar() {
        this.$store.calendar.render_calendar();
    },

    update_calendar($event) {
        const store = this.$store.calendar;
        store.debounceUpdate($event.detail.calendar)

        this.location_select_options = store.get_location_select_options();
        this.location_select_value = store.get_location_select_value();
    },

    remember_saved_dynamic_data() {
        this._saved_dynamic_data = _.cloneDeep(this.$store.calendar.dynamic_data);
    },

    // calendar-updated also fires for preview navigation, so only save when
    // dynamic_data itself changed, and only for users allowed to change it.
    calendar_updated() {
        const store = this.$store.calendar;

        if (this._applying_server_update) {
            this._applying_server_update = false;
            this.remember_saved_dynamic_data();
            return;
        }

        if (!store.perms.player_at_least('co-owner') || _.isEqual(store.dynamic_data, this._saved_dynamic_data)) {
            return;
        }

        this.remember_saved_dynamic_data();
        update_dynamic(store.hash);
    },

    evaluate_queryString() {
        const urlParams = new URLSearchParams(window.location.search);
        const store = this.$store.calendar;

        if (urlParams.has("year") && urlParams.has("month") && urlParams.has("day")) {
            let year = Number(urlParams.get('year'));
            let month = Number(urlParams.get('month'));
            let day = Number(urlParams.get('day'));

            if (isNaN(year) || isNaN(month) || isNaN(day)) {
                return false;
            }

            if (valid_preview_date(year, month, day) || store.perms.player_at_least('co-owner')) {
                this.$nextTick(() => {
                    store.set_selected_date({
                        year, month, day, follow: false
                    });
                });
            }

            return false;
        }

        if (urlParams.has('print')) {
            this.$nextTick(() => {
                this.$dispatch('register-render-callback', () => print());
            });
        }
    },

    locationChanged($event) {
        this.$store.calendar.set_current_location($event.target.value);
    }
});

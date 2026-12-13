import CollapsibleComponent from "./collapsible_component";

class ClockCollapsible extends CollapsibleComponent {

    collapsible_name = "ClockCollapsible"

	clock = {};

    _was_enabled = false;

    inboundProperties = {
        'clock': 'static_data.clock'
    };

    changeHandlers = {
        'clock': this.changed
    };

    outboundProperties = {
        "clock": "static_data.clock"
    }

    validators = {
        "clock": this.validateClock
    }

    loaded() {
        // Sync the transition tracker to the loaded state so the render
        // coupling only fires on a real user-driven enable, not on load of an
        // already-enabled clock.
        this._was_enabled = !!this.clock.enabled;
    }

    // Time maths divides by both, so an enabled clock needs at least one of each.
    validateClock() {
        if (!this.clock.enabled) {
            return [];
        }

        let errors = [];

        if (!(Number(this.clock.hours) > 0)) {
            errors.push({ path: 'clock.hours', message: 'If the clock is enabled, you need to have more than 0 hours per day.' });
        }

        if (!(Number(this.clock.minutes) > 0)) {
            errors.push({ path: 'clock.minutes', message: 'If the clock is enabled, you need to have more than 0 minutes per hour.' });
        }

        return errors;
    }

    changed(current, previous) {
        // Enabling the clock also turns on rendering, so it becomes visible
        // immediately. Only couples on the enabled false->true transition, so a
        // user who turns render off while the clock stays enabled isn't fought.
        if (current.enabled && !this._was_enabled) {
            this.clock.render = true;
        }
        this._was_enabled = current.enabled;

        this.$dispatch('clock-changed', {
            ...current
        });
    }
}

export default () => new ClockCollapsible();

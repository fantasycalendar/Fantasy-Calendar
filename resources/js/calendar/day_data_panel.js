import { moon_phases } from "./calendar_variables.js";

// The rows of the advanced day info panel, in display order. Season values live
// under epoch_data.season.
const FIELDS = [
    ['year', 'Year:'],
    ['era_year', 'Era year:'],
    ['timespan_index', 'Month index:'],
    ['timespan_number', 'Month number:'],
    ['timespan_count', 'Month count:'],
    ['num_timespans', 'Total month count:'],
    ['timespan_name', 'Month name:'],
    ['epoch', 'Epoch:'],
    ['day', 'Day:'],
    ['inverse_day', 'Inverse day:'],
    ['leap_day', 'Leap day index:'],
    ['year_day', 'Year day:'],
    ['week_day', 'Week day:'],
    ['week_day_name', 'Week day name:'],
    ['week_day_num', 'Week day num:'],
    ['inverse_week_day_num', 'Inverse week day num:'],
    ['month_week_num', 'Month week count:'],
    ['inverse_month_week_num', 'Inverse month week count:'],
    ['inverse_year_week_num', 'Inverse year week count:'],
    ['year_week_num', 'Year week count:'],
    ['total_week_num', 'Total week count:'],
    ['moon_phase', 'Moon phase:'],
    ['moon_phase_num_month', 'Moon phase month count:'],
    ['moon_phase_num_year', 'Moon phase year count:'],
    ['moon_phase_num_epoch', 'Moon phase count total:'],
    ['intercalary', 'Is intercalary:'],
    ['era', 'Era:'],
    ['cycle', 'Current cycle(s):'],
    ['season_name', 'Season name:'],
    ['season_index', 'Season index:'],
    ['season_perc', 'Season percentage:'],
    ['season_day', 'Season day:'],
];

function linesFor(key, value, static_data) {
    if (key === 'era') {
        const name = value > -1 ? static_data.eras?.[value]?.name : undefined;
        return name === undefined ? [] : [name];
    }

    if (key.startsWith('moon')) {
        return Object.entries(value ?? {}).map(([moon_index, moon_value]) => {
            const moon = static_data.moons?.[moon_index];
            if (!moon) return null;
            const shown = key === 'moon_phase'
                ? Object.keys(moon_phases[moon.granularity] ?? {})[moon_value] ?? moon_value
                : moon_value;
            return `${moon.name}: ${shown}`;
        }).filter(line => line !== null);
    }

    if (key === 'cycle') {
        return Object.entries(value ?? {})
            .map(([cycle_index, name_index]) => static_data.cycles?.data?.[cycle_index]?.names?.[name_index])
            .filter(name => name !== undefined);
    }

    return [String(value)];
}

export function dayDataRows(epoch_data, static_data) {
    return FIELDS.flatMap(([key, label]) => {
        const value = key.startsWith('season_') ? epoch_data.season?.[key] : epoch_data[key];

        if (value === undefined || value === null) {
            return [];
        }

        const lines = linesFor(key, value, static_data);
        return lines.length ? [{ label, lines }] : [];
    });
}

export default () => ({
    open: false,
    opened_at: 0,
    x: 0,
    y: 0,
    rows: [],

    show($event) {
        if (!$event.detail?.epoch_data) {
            return;
        }

        this.opened_at = $event.timeStamp ?? 0;
        this.rows = dayDataRows($event.detail.epoch_data, this.$store.calendar.static_data);
        this.x = $event.detail.x;
        this.y = $event.detail.y;
        this.open = true;

        // Once rendered, keep the whole panel inside the window.
        this.$nextTick?.(() => {
            this.x = Math.max(0, Math.min(this.x, window.innerWidth - this.$el.offsetWidth));
            this.y = Math.max(0, Math.min(this.y, window.innerHeight - this.$el.offsetHeight));
        });
    },

    // The context menu click that opens the panel also bubbles up as an
    // "outside" click, so ignore clicks from before it opened.
    close($event) {
        if ($event?.timeStamp !== undefined && $event.timeStamp <= this.opened_at) {
            return;
        }

        this.open = false;
    },
});

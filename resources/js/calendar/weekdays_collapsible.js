import CollapsibleComponent from "./collapsible_component";
import _ from "lodash";

class WeekdaysCollapsible extends CollapsibleComponent {

    collapsible_name = "WeekdaysCollapsible"

    overflow_weekdays = false;
    new_weekday_name = '';
    show_custom_week_warning = false;
    deleting = -1;

    weekdays = [];
    leap_days = [];
    first_day;

    inboundProperties = {
        'weekdays': 'static_data.year_data.global_week',
        'first_day': 'static_data.year_data.first_day',
        'leap_days': 'static_data.year_data.leap_days',
        'overflow_weekdays': 'static_data.year_data.overflow',
    };

    changeHandlers = {
        'weekdays': this.weekdaysChanged
    };

    outboundProperties = {
        'overflow_weekdays': 'static_data.year_data.overflow',
        'weekdays': 'static_data.year_data.global_week',
        'first_day': 'static_data.year_data.first_day'
    };

    draggableRef = "weekdays-sortable";

    loaded(static_data) {
        this.deleting = -1;
        this.show_custom_week_warning = static_data.year_data.timespans.some(timespan => timespan?.week?.length)
            || static_data.year_data.leap_days.some(leapDay => leapDay.adds_week_day);
    }

    weekdaysChanged() {
        this.new_weekday_name = '';
        this.deleting = -1;
    }

    addNewDay() {
        let weekdays = _.clone(this.weekdays);
        weekdays.push(this.new_weekday_name || "New weekday");
        this.new_weekday_name = '';
        this.weekdays = weekdays;
    }

    removeWeekday(index) {
        // A calendar needs at least one weekday.
        if (this.weekdays.length <= 1) {
            return;
        }

        this.weekdays.splice(index, 1);
        this.deleting = -1;

        // first_day is 1-based: keep it on the same weekday when an earlier one
        // goes, otherwise on the same position within the shorter week.
        if (this.first_day) {
            if (index < this.first_day - 1) {
                this.first_day--;
            }
            this.first_day = Math.min(this.first_day, this.weekdays.length);
        }
    }

    reorderSortable(start, end) {
        let weekdays = JSON.parse(JSON.stringify(this.weekdays));

        const elem = weekdays.splice(start, 1)[0];
        weekdays.splice(end, 0, elem);

        this.weekdays = weekdays;
    }
}

export default () => new WeekdaysCollapsible();

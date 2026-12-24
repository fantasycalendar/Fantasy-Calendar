// The edit page's calendar name input. An empty name is reported as an error
// (which blocks saving) and isn't passed on to the calendar.
export default (name = '') => ({
    name,

    change() {
        if (this.name.trim() === '') {
            this.$dispatch('calendar-validation-failed', {
                key: 'CalendarName',
                errors: ['The calendar name cannot be empty.'],
            });
            return;
        }

        this.$dispatch('calendar-validation-succeeded', { key: 'CalendarName' });
        this.$dispatch('calendar-updating', {
            calendar: {
                calendar_name: this.name,
            },
        });
    },
});

const VISIBLE_FOR = 2000;
const FADE_OUT = 500;

export function notificationArea() {
    return {
        notifications: [],
        next_id: 0,

        add(e) {
            this.notifications.push({
                id: this.next_id++,
                type: e.detail.type === "warn" ? "warning" : e.detail.type,
                content: e.detail.content,
            });
        },

        remove(notification) {
            this.notifications = this.notifications.filter(i => i.id !== notification.id);
        },
    };
}

// One toast; `notification` and `remove` come from the surrounding area/x-for.
export function notificationToast() {
    return {
        show: false,
        dismissed: false,
        timeout: null,
        removal: null,

        init() {
            this.$nextTick(() => this.show = true);
            this.startTimeout();
        },

        startTimeout() {
            clearTimeout(this.timeout);
            this.timeout = setTimeout(() => this.transitionOut(), VISIBLE_FOR);
        },

        transitionOut() {
            clearTimeout(this.timeout);
            this.show = false;
            this.removal = setTimeout(() => this.remove(this.notification), FADE_OUT);
        },

        // Hovering keeps the toast, and brings it back if it was fading out.
        hold() {
            if (this.dismissed) return;

            clearTimeout(this.timeout);
            clearTimeout(this.removal);
            this.show = true;
        },

        release() {
            if (this.dismissed) return;

            this.startTimeout();
        },

        dismiss() {
            this.dismissed = true;
            this.transitionOut();
        },
    };
}

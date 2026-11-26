<div
    x-data="context_menu"
    id='context_menu'
    x-ref='context_menu'
    x-show="open"
    x-cloak
    @context-menu.window="activate"
    @date-context-menu.window="activate_for_date"
    @event-context-menu.window="activate_for_event"
    @click.outside="deactivate"
    @keydown.escape.window="open && deactivate()"
    @scroll.window.capture="open && deactivate()"
    @resize.window="open && deactivate()"
    :style="`left: ${x}px; top: ${y}px;`"
    >
    <template x-for="item in items">
        <div
            class="context_menu_item"
            x-show="shouldBeVisible(item)"
            :disabled="shouldDisable(item)"
        >
            <i :class="item.icon"></i>
            <div
                x-text="item.name"
                @click="item.callback(); deactivate();"
                ></div>
        </div>
    </template>
</div>

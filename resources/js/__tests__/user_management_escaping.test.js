// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';

const swal = vi.hoisted(() => ({}));
vi.mock('sweetalert2', () => ({ default: swal }));
const axios = vi.hoisted(() => ({}));
vi.mock('axios', () => ({ default: axios }));

const { default: userManagementFactory } = await import('../calendar/user_management_collapsible.js');

/**
 * Usernames are free text and invite "emails" come from user input, so the
 * removal confirmations must escape them before handing them to Swal's `html`.
 */
const payload = '<img src=x onerror="alert(1)">';

function makeComponent(users) {
    const component = userManagementFactory();
    component.users = users;
    return component;
}

describe('UserManagementCollapsible removal dialogs', () => {
    beforeEach(() => {
        swal.fire = vi.fn(() => new Promise(() => {}));
    });

    it('escapes the username when removing a user', () => {
        makeComponent([{ id: 5, username: payload }]).removeUser(5);

        const html = swal.fire.mock.calls[0][0].html;
        expect(html).not.toContain('<img');
        expect(html).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
    });

    it('escapes the email when cancelling an invite', () => {
        makeComponent([{ id: 'invite-1', username: payload }]).removeUser('invite-1');

        const html = swal.fire.mock.calls[0][0].html;
        expect(html).not.toContain('<img');
        expect(html).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
    });
});

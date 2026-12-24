<?php

namespace Tests\Feature\Calendar;

use App\Models\Calendar;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * A child calendar's pages only need to know *that* it has a parent, not the
 * parent's data, which may belong to a private calendar and includes its
 * advancement webhook URL.
 */
class ChildCalendarParentLeakTest extends TestCase
{
    use RefreshDatabase;

    private const PARENT_WEBHOOK = 'https://discord.com/api/webhooks/123/parent-secret-token';

    private function makeLinkedPair(): array
    {
        $staticData = json_decode(
            file_get_contents(base_path('database/seeders/presets/gregorian.json')),
            true
        )['static_data'];

        $owner = User::factory()->create(['agreement_id' => 1]);

        $parent = Calendar::factory()->create([
            'user_id' => $owner->id,
            'name' => 'Secret Parent',
            'static_data' => $staticData,
            'advancement_webhook_url' => self::PARENT_WEBHOOK,
        ]);

        $child = Calendar::factory()->create([
            'user_id' => $owner->id,
            'static_data' => $staticData,
            'parent_id' => $parent->id,
            'parent_link_date' => [1, 0, 1],
            'parent_offset' => 0,
        ]);

        return [$parent, $child];
    }

    public function test_the_view_page_does_not_embed_the_parent_calendar()
    {
        [, $child] = $this->makeLinkedPair();

        $this->get(route('calendars.show', ['calendar' => $child]))
            ->assertOk()
            ->assertSee('has_parent: true', false)
            ->assertDontSee('parent-secret-token', false);
    }

    public function test_the_edit_page_does_not_embed_the_parent_calendar()
    {
        [, $child] = $this->makeLinkedPair();

        $this->actingAs($child->user)
            ->get(route('calendars.edit', ['calendar' => $child]))
            ->assertOk()
            ->assertSee('has_parent: true', false)
            ->assertDontSee('parent-secret-token', false);
    }

    public function test_unlinked_calendars_report_no_parent()
    {
        [$parent] = $this->makeLinkedPair();

        $this->get(route('calendars.show', ['calendar' => $parent]))
            ->assertOk()
            ->assertSee('has_parent: false', false);
    }
}

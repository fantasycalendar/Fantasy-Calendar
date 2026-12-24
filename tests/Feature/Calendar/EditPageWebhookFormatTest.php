<?php

namespace Tests\Feature\Calendar;

use App\Models\Calendar;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The edit page's real-time advancement section shows the saved webhook
 * format, so the page has to send it along.
 */
class EditPageWebhookFormatTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_edit_page_includes_the_webhook_format()
    {
        $staticData = json_decode(
            file_get_contents(base_path('database/seeders/presets/gregorian.json')),
            true
        )['static_data'];

        $calendar = Calendar::factory()->create([
            'user_id' => User::factory()->create(['agreement_id' => 1])->id,
            'static_data' => $staticData,
            'advancement_webhook_format' => 'raw_json',
        ]);

        $this->actingAs($calendar->user)
            ->get(route('calendars.edit', ['calendar' => $calendar]))
            ->assertOk()
            ->assertSee("advancement_webhook_format: 'raw_json'", false);
    }
}

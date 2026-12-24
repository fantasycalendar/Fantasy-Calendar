<?php

namespace Tests\Feature\Calendar;

use App\Models\Calendar;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Calendar names are user text and end up in the page <title>, which every
 * visitor of a public calendar loads, so they must be escaped there.
 */
class CalendarNameInTitleTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_calendar_name_is_escaped_in_the_page_title()
    {
        $calendar = Calendar::factory()->create([
            'user_id' => User::factory()->create(['agreement_id' => 1])->id,
            'name' => '</title><script>alert(1)</script>',
            'static_data' => json_decode(
                file_get_contents(base_path('database/seeders/presets/gregorian.json')),
                true
            )['static_data'],
        ]);

        $this->get(route('calendars.show', ['calendar' => $calendar]))
            ->assertOk()
            ->assertDontSee('<script>alert(1)</script>', false)
            ->assertSee('&lt;/title&gt;&lt;script&gt;alert(1)&lt;/script&gt; - Fantasy Calendar', false);
    }
}

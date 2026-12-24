<?php

namespace Tests\Feature\Calendar;

use App\Models\Calendar;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * last_dynamic_change / last_static_change drive the "calendar was updated
 * before you saved" check, so afternoon saves must not be recorded as morning.
 */
class CalendarChangeTimestampsTest extends TestCase
{
    use RefreshDatabase;

    private function makeCalendar(): Calendar
    {
        $staticData = json_decode(
            file_get_contents(base_path('database/seeders/presets/gregorian.json')),
            true
        )['static_data'];

        return Calendar::factory()->create([
            'user_id' => User::factory()->create()->id,
            'static_data' => $staticData,
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_change_timestamps_use_the_24_hour_clock()
    {
        $calendar = $this->makeCalendar();
        Carbon::setTestNow('2026-10-15 21:30:00');

        $calendar->dynamic_data = array_merge($calendar->dynamic_data, ['day' => 2]);
        $static = $calendar->static_data;
        $static['settings']['hide_events'] = !($static['settings']['hide_events'] ?? false);
        $calendar->static_data = $static;
        $calendar->save();

        $raw = Calendar::whereKey($calendar->id)->first()->getRawOriginal();
        $this->assertSame('2026-10-15 21:30:00', $raw['last_dynamic_change']);
        $this->assertSame('2026-10-15 21:30:00', $raw['last_static_change']);

        // Same string the last_changed endpoint returns from the database, so
        // the frontend parses both the same way.
        $this->assertSame('2026-10-15 21:30:00', $calendar->last_dynamic_change);
    }
}

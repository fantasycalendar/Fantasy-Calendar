<?php

namespace Tests\Feature\Calendar;

use App\Models\Calendar;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * A calendar must have a name.
 */
class CalendarNameRequiredTest extends TestCase
{
    use RefreshDatabase;

    private function staticData(): string
    {
        return json_encode(json_decode(
            file_get_contents(base_path('database/seeders/presets/gregorian.json')),
            true
        )['static_data']);
    }

    private function makeCalendar(): Calendar
    {
        return Calendar::factory()->create([
            'user_id' => User::factory()->create(['agreement_id' => 1])->id,
            'name' => 'Named',
            'static_data' => json_decode($this->staticData(), true),
        ]);
    }

    public function test_renaming_to_an_empty_name_is_refused()
    {
        $calendar = $this->makeCalendar();

        $this->actingAs($calendar->user)
            ->patchJson(route('calendars.update', ['calendar' => $calendar]), ['name' => '   '])
            ->assertStatus(422);

        $this->assertSame('Named', $calendar->fresh()->name);
    }

    public function test_renaming_to_a_real_name_still_works()
    {
        $calendar = $this->makeCalendar();

        $this->actingAs($calendar->user)
            ->patchJson(route('calendars.update', ['calendar' => $calendar]), ['name' => 'Renamed'])
            ->assertOk();

        $this->assertSame('Renamed', $calendar->fresh()->name);
    }

    public function test_creating_a_calendar_without_a_name_is_refused()
    {
        $user = User::factory()->create(['agreement_id' => 1]);

        $this->actingAs($user)
            ->postJson(route('calendars.store'), [
                'name' => '',
                'static_data' => $this->staticData(),
                'dynamic_data' => json_encode(['year' => 1, 'timespan' => 0, 'day' => 1]),
                'events' => '[]',
                'event_categories' => '[]',
            ])
            ->assertStatus(422);

        $this->assertSame(0, Calendar::where('user_id', $user->id)->count());
    }
}

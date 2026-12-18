<?php

namespace Tests\Feature\Calendar;

use App\Jobs\SaveEventCategories;
use App\Models\Calendar;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Event category names are plain text, stored with the same rules as event
 * names: complete tags removed, entities decoded, plain-text "<" kept.
 */
class EventCategoryNameNormalizationTest extends TestCase
{
    use RefreshDatabase;

    private function makeCalendar(): Calendar
    {
        return Calendar::factory()->create([
            'user_id' => User::factory()->create()->id,
            'static_data' => json_decode(
                file_get_contents(base_path('database/seeders/presets/gregorian.json')),
                true
            )['static_data'],
        ]);
    }

    private function category(array $overrides = []): array
    {
        return array_merge([
            'id' => 'new-category',
            'name' => 'Holidays',
            'category_settings' => ['hide' => false, 'player_usable' => false],
            'event_settings' => ['color' => 'Dark-Solid', 'text' => 'text', 'hide' => false, 'print' => false],
            'sort_by' => 0,
        ], $overrides);
    }

    public function test_new_category_names_are_normalized()
    {
        $calendar = $this->makeCalendar();

        SaveEventCategories::dispatchSync([
            $this->category(['name' => '<b>Level <5</b> &amp; up']),
        ], $calendar->id);

        $this->assertSame('Level <5 & up', $calendar->event_categories()->first()->name);
    }

    public function test_updated_category_names_are_normalized()
    {
        $calendar = $this->makeCalendar();
        $ids = SaveEventCategories::dispatchSync([$this->category()], $calendar->id);
        $id = $ids->first();

        SaveEventCategories::dispatchSync([
            $this->category(['id' => $id, 'name' => 'Rock &amp; <script>x</script>Roll']),
        ], $calendar->id);

        $this->assertSame('Rock & xRoll', $calendar->event_categories()->find($id)->name);
    }
}

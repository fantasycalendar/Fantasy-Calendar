<?php

namespace Tests\Feature\Calendar;

use App\Models\Calendar;
use App\Models\User;
use Illuminate\Support\Arr;
use Tests\TestCase;

class StaticDataCacheTest extends TestCase
{
    private const MONTH_NAME = 'year_data.timespans.0.name';

    public function test_reads_reflect_writes()
    {
        $calendar = $this->createCalendar();
        $this->assertEquals('Hammer', $this->monthName($calendar));

        $calendar->static_data = $this->withMonthName($calendar, 'Alturiak');

        $this->assertEquals('Alturiak', $this->monthName($calendar));
    }

    public function test_changing_a_returned_array_does_not_change_the_model()
    {
        $calendar = $this->createCalendar();

        $staticData = $calendar->static_data;
        Arr::set($staticData, self::MONTH_NAME, 'Alturiak');

        $this->assertEquals('Hammer', $this->monthName($calendar));
    }

    public function test_strings_are_trimmed()
    {
        $calendar = $this->createCalendar();
        $this->assertEquals('Hammer', $this->monthName($calendar));

        $calendar->static_data = $this->withMonthName($calendar, '  Alturiak  ');

        $this->assertEquals('Alturiak', $this->monthName($calendar));
    }

    public function test_reloading_from_the_database_picks_up_other_writes()
    {
        $calendar = $this->createCalendar();
        $this->assertEquals('Hammer', $this->monthName($calendar));

        $other = Calendar::find($calendar->id);
        $other->static_data = $this->withMonthName($other, 'Alturiak');
        $other->saveQuietly();

        $calendar->refresh();

        $this->assertEquals('Alturiak', $this->monthName($calendar));
    }

    private function monthName(Calendar $calendar): string
    {
        return Arr::get($calendar->static_data, self::MONTH_NAME);
    }

    private function withMonthName(Calendar $calendar, string $name): array
    {
        $staticData = $calendar->static_data;
        Arr::set($staticData, self::MONTH_NAME, $name);

        return $staticData;
    }

    private function createCalendar(): Calendar
    {
        return Calendar::factory()->for(User::factory()->create())->create([
            'dynamic_data' => ['year' => 1, 'timespan' => 0, 'day' => 1],
            'static_data' => [
                'year_data' => [
                    'first_day' => 1,
                    'overflow' => true,
                    'global_week' => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
                    'timespans' => [['name' => ' Hammer ', 'type' => 'month', 'length' => 30, 'interval' => 1, 'offset' => 0]],
                    'leap_days' => [],
                ],
                'eras' => [],
                'settings' => ['year_zero_exists' => false],
            ],
        ]);
    }
}

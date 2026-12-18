<?php

namespace Tests\Feature\Calendar;

use App\Events\DateChanged;
use App\Facades\Epoch;
use App\Models\Calendar;
use App\Models\User;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

/**
 * Uses a calendar with twelve 30-day months, no leap days and no year zero,
 * so a date's epoch is (year - 1) * 360 + month * 30 + (day - 1).
 */
class CalendarEpochOnSaveTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Event::fake([DateChanged::class]);
    }

    public function test_time_only_change_keeps_the_epoch_without_walking_the_year()
    {
        $calendar = $this->createCalendar(5, 3, 10, 14, 0);
        $this->assertEquals(1539, $calendar->dynamic('epoch'));

        $epochFactory = Epoch::partialMock();
        $epochFactory->shouldNotReceive('forCalendarYear');
        $epochFactory->shouldNotReceive('forCalendarDay');

        $calendar->addMinutes(30)->save();
        $calendar->refresh();

        $this->assertEquals(
            ['epoch' => 1539, 'year' => 5, 'timespan' => 3, 'day' => 10, 'hour' => 14, 'minute' => 30],
            $this->dateOf($calendar)
        );
    }

    /**
     * @dataProvider rolloverProvider
     */
    public function test_rollovers_recalculate_the_epoch(array $start, array $expected)
    {
        $calendar = $this->createCalendar(...$start);

        $calendar->addMinute()->save();
        $calendar->refresh();

        $this->assertEquals($expected, $this->dateOf($calendar));
    }

    public static function rolloverProvider(): array
    {
        return [
            'hour into the next day' => [
                [5, 3, 10, 23, 59],
                ['epoch' => 1540, 'year' => 5, 'timespan' => 3, 'day' => 11, 'hour' => 0, 'minute' => 0],
            ],
            'day into the next month' => [
                [5, 3, 30, 23, 59],
                ['epoch' => 1560, 'year' => 5, 'timespan' => 4, 'day' => 1, 'hour' => 0, 'minute' => 0],
            ],
            'month into the next year' => [
                [5, 11, 30, 23, 59],
                ['epoch' => 1800, 'year' => 6, 'timespan' => 0, 'day' => 1, 'hour' => 0, 'minute' => 0],
            ],
        ];
    }

    public function test_epoch_sent_with_an_unchanged_date_is_kept()
    {
        $calendar = $this->createCalendar(5, 3, 10, 14, 0);

        // The browser recalculates the epoch when the calendar's structure is edited.
        $calendar->dynamic_data = array_merge($calendar->dynamic_data, ['epoch' => 1600]);
        $calendar->save();
        $calendar->refresh();

        $this->assertEquals(1600, $calendar->dynamic('epoch'));
    }

    private function createCalendar(int $year, int $timespan, int $day, int $hour, int $minute): Calendar
    {
        return Calendar::factory()->for(User::factory()->create())->create([
            'dynamic_data' => compact('year', 'timespan', 'day', 'hour', 'minute'),
            'static_data' => [
                'year_data' => [
                    'first_day' => 1,
                    'overflow' => true,
                    'global_week' => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
                    'timespans' => collect(range(1, 12))
                        ->map(fn($month) => ['name' => "Month $month", 'type' => 'month', 'length' => 30, 'interval' => 1, 'offset' => 0])
                        ->all(),
                    'leap_days' => [],
                ],
                'clock' => ['enabled' => true, 'render' => true, 'hours' => 24, 'minutes' => 60, 'offset' => 0, 'crowding' => 0],
                'eras' => [],
                'moons' => [],
                'cycles' => ['format' => '', 'data' => []],
                'seasons' => ['data' => [], 'locations' => [], 'global_settings' => []],
                'settings' => ['year_zero_exists' => false],
            ],
        ]);
    }

    private function dateOf(Calendar $calendar): array
    {
        return collect(['epoch', 'year', 'timespan', 'day', 'hour', 'minute'])
            ->mapWithKeys(fn($key) => [$key => $calendar->dynamic($key)])
            ->all();
    }
}

<?php

namespace Tests\Feature\Calendar;

use App\Events\DateChanged;
use App\Facades\Epoch;
use App\Jobs\SyncCalendarChild;
use App\Models\Calendar;
use App\Models\User;
use Illuminate\Support\Facades\Event;
use Tests\TestCase;

class SyncCalendarChildTest extends TestCase
{
    /**
     * The parent has 26-hour days and the child has 24-hour days, mirroring a linked pair on the live app.
     * Every 12 parent days span 13 child days, so the child's start of day drifts relative to the parent's.
     *
     * @dataProvider differentClockProvider
     */
    public function test_child_time_accounts_for_differing_day_lengths(array $parentDate, int $parentOffset, array $expected)
    {
        [$parent, $child] = $this->createLinkedCalendars($parentOffset);

        $parent->setDate(...$parentDate)->save();

        (new SyncCalendarChild($parent, $child, $parent->dynamic('epoch')))->handle();

        $child->refresh();

        $this->assertEquals($expected, [
            'epoch' => $child->dynamic('epoch'),
            'year' => $child->dynamic('year'),
            'timespan' => $child->dynamic('timespan'),
            'day' => $child->dynamic('day'),
            'hour' => $child->dynamic('hour'),
            'minute' => $child->dynamic('minute'),
        ]);
    }

    public static function differentClockProvider(): array
    {
        return [
            // Parent epoch 369262 + 309898 = 679160 parent days = 735756⅔ child days, which is 16:00 on child epoch 735756.
            'live calendars at 14:00 roll into the next child day' => [
                [1015, 5, 27, 14, 0],
                -309898,
                ['epoch' => 735757, 'year' => 2015, 'timespan' => 5, 'day' => 9, 'hour' => 6, 'minute' => 0],
            ],
            'parent midnight lands on the fractional child day' => [
                [1015, 5, 27, 0, 0],
                -309898,
                ['epoch' => 735756, 'year' => 2015, 'timespan' => 5, 'day' => 8, 'hour' => 16, 'minute' => 0],
            ],
            'parent minutes carry into the child hour' => [
                [1015, 5, 27, 7, 45],
                -309898,
                ['epoch' => 735756, 'year' => 2015, 'timespan' => 5, 'day' => 8, 'hour' => 23, 'minute' => 45],
            ],
            'parent hours beyond the child day length roll over' => [
                [1015, 5, 27, 25, 30],
                -309898,
                ['epoch' => 735757, 'year' => 2015, 'timespan' => 5, 'day' => 9, 'hour' => 17, 'minute' => 30],
            ],
        ];
    }

    public function test_negative_epochs_keep_a_positive_time_of_day()
    {
        [$parent, $child] = $this->createLinkedCalendars(0);

        $parent->setDate(-1, 12, 28, 0, 0)->save();
        $this->assertEquals(-1, $parent->dynamic('epoch'));

        (new SyncCalendarChild($parent, $child, $parent->dynamic('epoch')))->handle();

        $child->refresh();

        // Parent epoch -1 = -1 1/12 child days, which is 22:00 on child epoch -2.
        $this->assertEquals(
            ['epoch' => -2, 'hour' => 22, 'minute' => 0],
            [
                'epoch' => $child->dynamic('epoch'),
                'hour' => $child->dynamic('hour'),
                'minute' => $child->dynamic('minute'),
            ]
        );
    }

    public function test_time_change_within_the_same_child_day_skips_the_year_calculation()
    {
        [$parent, $child] = $this->createLinkedCalendars(-309898);

        $parent->setDate(1015, 5, 27, 0, 0)->save();
        (new SyncCalendarChild($parent, $child, $parent->dynamic('epoch')))->handle();
        $child->refresh();
        $this->assertEquals([735756, 16, 0], [$child->dynamic('epoch'), $child->dynamic('hour'), $child->dynamic('minute')]);

        $parent->setDate(1015, 5, 27, 7, 45)->save();

        $epochFactory = Epoch::partialMock();
        $epochFactory->shouldNotReceive('forCalendarYear');
        $epochFactory->shouldNotReceive('forCalendarDay');

        (new SyncCalendarChild($parent, $child, $parent->dynamic('epoch')))->handle();

        $child->refresh();

        $this->assertEquals(
            ['epoch' => 735756, 'year' => 2015, 'timespan' => 5, 'day' => 8, 'hour' => 23, 'minute' => 45],
            [
                'epoch' => $child->dynamic('epoch'),
                'year' => $child->dynamic('year'),
                'timespan' => $child->dynamic('timespan'),
                'day' => $child->dynamic('day'),
                'hour' => $child->dynamic('hour'),
                'minute' => $child->dynamic('minute'),
            ]
        );
    }

    private function createLinkedCalendars(int $parentOffset): array
    {
        Event::fake([DateChanged::class]);

        $user = User::factory()->create();

        $parent = Calendar::factory()->for($user)->create([
            'name' => 'Parent with 26-hour days',
            'dynamic_data' => ['year' => 1, 'timespan' => 0, 'day' => 1, 'epoch' => 0, 'hour' => 0, 'minute' => 0],
            'static_data' => $this->staticData(
                collect(range(1, 13))->map(fn($month) => $this->month("Month $month", 28))->all(),
                [],
                26
            ),
        ]);

        $child = Calendar::factory()->for($user)->create([
            'name' => 'Gregorian child',
            'parent_id' => $parent->id,
            'parent_offset' => $parentOffset,
            'dynamic_data' => ['year' => 1, 'timespan' => 0, 'day' => 1, 'epoch' => 0, 'hour' => 0, 'minute' => 0],
            'static_data' => $this->staticData(
                [
                    $this->month('January', 31),
                    $this->month('February', 28),
                    $this->month('March', 31),
                    $this->month('April', 30),
                    $this->month('May', 31),
                    $this->month('June', 30),
                    $this->month('July', 31),
                    $this->month('August', 31),
                    $this->month('September', 30),
                    $this->month('October', 31),
                    $this->month('November', 30),
                    $this->month('December', 31),
                ],
                [[
                    'name' => 'Leap Day',
                    'intercalary' => false,
                    'timespan' => 1,
                    'adds_week_day' => false,
                    'day' => 0,
                    'week_day' => '',
                    'interval' => '400,!100,4',
                    'offset' => 0,
                ]],
                24
            ),
        ]);

        return [$parent, $child];
    }

    private function staticData(array $timespans, array $leapDays, int $hours): array
    {
        return [
            'year_data' => [
                'first_day' => 1,
                'overflow' => true,
                'global_week' => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
                'timespans' => $timespans,
                'leap_days' => $leapDays,
            ],
            'clock' => [
                'enabled' => true,
                'render' => true,
                'link_scale' => true,
                'hours' => $hours,
                'minutes' => 60,
                'offset' => 0,
                'crowding' => 0,
            ],
            'eras' => [],
            'moons' => [],
            'cycles' => ['format' => '', 'data' => []],
            'seasons' => ['data' => [], 'locations' => [], 'global_settings' => []],
            'settings' => ['year_zero_exists' => false],
        ];
    }

    private function month(string $name, int $length): array
    {
        return ['name' => $name, 'type' => 'month', 'length' => $length, 'interval' => 1, 'offset' => 0];
    }
}

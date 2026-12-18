<?php

namespace App\Observers;

use App\Models\Calendar;
use App\Events\DateChanged;

class CalendarObserver
{
    public function saving(Calendar $calendar) {
        if($calendar->isDirty('dynamic_data')) {
            $calendar->last_dynamic_change = date('Y-m-d h:i:s');
            if (!$this->dateIsUnchanged($calendar)) {
                $calendar->dynamic('epoch', $calendar->epoch->epoch);
            }

            DateChanged::dispatchIf($calendar->children()->exists(), $calendar, $calendar->dynamic('epoch'));
        }

        if($calendar->isDirty('static_data')) {
            $calendar->last_static_change = date('Y-m-d h:i:s');
        }
    }

    private function dateIsUnchanged(Calendar $calendar): bool
    {
        $original = $calendar->getOriginal('dynamic_data') ?? [];

        return isset($original['epoch'])
            && $calendar->dynamic('epoch') !== null
            && collect(['year', 'timespan', 'day'])
                ->every(fn($key) => ($original[$key] ?? null) == $calendar->dynamic($key));
    }

    public function replicating(Calendar $calendar) {
        $calendar->hash = md5($calendar->name.json_encode($calendar->dynamic_data).json_encode($calendar->static_data).date('D M d, Y G:i'));
    }

    public function deleted(Calendar $calendar) {

    }
}

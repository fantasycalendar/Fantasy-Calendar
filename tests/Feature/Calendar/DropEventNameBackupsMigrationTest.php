<?php

namespace Tests\Feature\Calendar;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class DropEventNameBackupsMigrationTest extends TestCase
{
    private function migration()
    {
        return require database_path('migrations/2026_11_28_000000_drop_calendar_event_name_backups.php');
    }

    public function test_up_drops_the_backups_table()
    {
        if (!Schema::hasTable('calendar_event_name_backups')) {
            Schema::create('calendar_event_name_backups', function (Blueprint $table) {
                $table->unsignedBigInteger('event_id')->primary();
                $table->string('name');
            });
        }

        $this->migration()->up();

        $this->assertFalse(Schema::hasTable('calendar_event_name_backups'));
    }

    public function test_up_is_harmless_when_the_table_is_already_gone()
    {
        Schema::dropIfExists('calendar_event_name_backups');

        $this->migration()->up();

        $this->assertFalse(Schema::hasTable('calendar_event_name_backups'));
    }
}

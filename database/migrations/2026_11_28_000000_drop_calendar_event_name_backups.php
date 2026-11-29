<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

/**
 * The event name normalization (2026_10_15_000000_normalize_event_names) has
 * held up, so its backup of the original names is no longer needed.
 *
 * There's no down(): once the table is gone the original names can't be
 * restored, and the normalize migration's down() skips a missing table.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('calendar_event_name_backups');
    }
};

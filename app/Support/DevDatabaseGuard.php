<?php

namespace App\Support;

/**
 * The testing database gets dropped and recreated freely. Refuse to do that to
 * a database that is actually the dev database under another connection's
 * name — e.g. TESTING_DB_DATABASE accidentally set to DB_DATABASE.
 */
class DevDatabaseGuard
{
    public static function assertNotDevDatabase(string $connection, ?string $database): void
    {
        if ($connection === 'mysql') {
            return;
        }

        if ($database !== null && $database === config('database.connections.mysql.database')) {
            throw new \RuntimeException(
                "Refusing to use the dev database \"{$database}\" for the \"{$connection}\" connection; give it its own database name."
            );
        }
    }
}

<?php

namespace Tests\Feature\Console;

use App\Support\DevDatabaseGuard;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * The testing database is dropped and recreated on every test run. If it is
 * ever configured with the dev database's name, that must fail loudly rather
 * than wipe the dev database.
 *
 * These tests point the "dev" connection at a throwaway name, so a broken guard
 * can only ever replace that.
 */
class DbCreateGuardTest extends TestCase
{
    private const DECOY = 'fc-guard-test-decoy';

    private string $testingDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->testingDatabase = config('database.connections.testing.database');
        config(['database.connections.mysql.database' => self::DECOY]);
    }

    protected function tearDown(): void
    {
        config(['database.connections.testing.database' => $this->testingDatabase]);
        DB::connection('testing')->statement('DROP DATABASE IF EXISTS `' . self::DECOY . '`');

        parent::tearDown();
    }

    public function test_db_create_refuses_to_replace_the_dev_database_from_another_connection()
    {
        config(['database.connections.testing.database' => self::DECOY]);

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('Refusing to use the dev database');

        Artisan::call('db:create');
    }

    public function test_db_create_refuses_an_explicit_dev_database_name_from_another_connection()
    {
        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('Refusing to use the dev database');

        Artisan::call('db:create', ['name' => self::DECOY]);
    }

    public function test_the_guard_allows_a_separate_testing_database()
    {
        DevDatabaseGuard::assertNotDevDatabase('testing', 'fantasy-calendar-testing');

        $this->addToAssertionCount(1);
    }

    public function test_the_guard_allows_the_dev_connection_to_manage_its_own_database()
    {
        DevDatabaseGuard::assertNotDevDatabase('mysql', self::DECOY);

        $this->addToAssertionCount(1);
    }
}

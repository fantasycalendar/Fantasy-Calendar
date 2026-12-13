<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

/**
 * Anything before `<?php` is printed as soon as the file is loaded. If that
 * happens before the response headers go out (e.g. a language file loaded for
 * a validation error), the status code is lost and the response becomes 200.
 */
class PhpFilesStartWithOpenTagTest extends TestCase
{
    public function test_php_files_start_with_the_open_tag()
    {
        $root = dirname(__DIR__, 2);
        $offenders = [];

        foreach (['app', 'bootstrap', 'config', 'database', 'lang', 'routes', 'tests'] as $directory) {
            $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator("$root/$directory"));

            foreach ($files as $file) {
                if (!$file->isFile() || $file->getExtension() !== 'php' || str_ends_with($file->getFilename(), '.blade.php')) {
                    continue;
                }

                if (!str_starts_with(file_get_contents($file->getPathname()), '<?php')) {
                    $offenders[] = substr($file->getPathname(), strlen($root) + 1);
                }
            }
        }

        $this->assertSame([], $offenders);
    }
}

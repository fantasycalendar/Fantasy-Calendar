<?php

namespace Tests\Feature\View;

use Tests\TestCase;

/**
 * Each alert type has its own icon unless one is given; icon="" hides it.
 */
class AlertComponentTest extends TestCase
{
    private function iconClasses(string $blade): array
    {
        preg_match('/<i class="([^"]*)"/', (string) $this->blade($blade), $matches);

        return preg_split('/\s+/', trim($matches[1] ?? ''), -1, PREG_SPLIT_NO_EMPTY);
    }

    public static function types(): array
    {
        return [
            'notice' => ['notice', 'fa-info-circle'],
            'warning' => ['warning', 'fa-exclamation-triangle'],
            'danger' => ['danger', 'fa-times-circle'],
            'success' => ['success', 'fa-check-circle'],
        ];
    }

    /**
     * @dataProvider types
     */
    public function test_each_type_shows_exactly_its_own_icon(string $type, string $glyph)
    {
        $classes = $this->iconClasses("<x-alert type=\"{$type}\">Hi</x-alert>");

        $this->assertContains('fa', $classes);
        $this->assertSame([$glyph], array_values(array_filter($classes, fn ($class) => str_starts_with($class, 'fa-'))));
    }

    public function test_a_given_icon_replaces_the_types_icon()
    {
        $classes = $this->iconClasses('<x-alert type="success" icon="fa fa-star">Hi</x-alert>');

        $this->assertSame(['fa-star'], array_values(array_filter($classes, fn ($class) => str_starts_with($class, 'fa-'))));
    }

    public function test_an_empty_icon_shows_no_glyph()
    {
        $classes = $this->iconClasses('<x-alert type="success" icon="">Hi</x-alert>');

        $this->assertSame([], array_values(array_filter($classes, fn ($class) => str_starts_with($class, 'fa-'))));
    }
}

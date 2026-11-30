<?php

namespace Tests\Feature\View;

use Tests\TestCase;

/**
 * Sortable rows start collapsed unless the list asks for them expanded, rather
 * than depending on what the surrounding loop variable is called.
 */
class SortableItemComponentTest extends TestCase
{
    private function initialState(string $attributes = ''): string
    {
        // Rendering a named slot inline leaves an empty output buffer open.
        $level = ob_get_level();
        $html = (string) $this->blade("<x-sortable-item {$attributes}><x-slot:inputs><input></x-slot:inputs>Body</x-sortable-item>");
        while (ob_get_level() > $level) {
            ob_end_clean();
        }
        preg_match('/x-data="\{ collapsed: ([^}]*) \}"/', $html, $matches);

        return trim($matches[1] ?? '');
    }

    public function test_rows_start_collapsed_by_default()
    {
        $this->assertSame('true', $this->initialState());
    }

    public function test_rows_can_start_expanded()
    {
        $this->assertSame('false', $this->initialState(':start-expanded="true"'));
    }

    public function test_seasons_rows_start_expanded()
    {
        $blade = file_get_contents(resource_path('views/components/seasons-collapsible.blade.php'));

        $this->assertMatchesRegularExpression('/<x-sortable-item[^>]*:start-expanded="true"/', $blade);
    }
}

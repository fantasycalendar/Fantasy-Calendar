<?php

namespace Tests\Feature;

use Mews\Purifier\Facades\Purifier;
use Tests\TestCase;

/**
 * Event descriptions, comments and era descriptions are purified with the
 * `default` profile. It must keep the formatting the editors produce (Quill's
 * lists and headings, plus what the old Trumbowyg editor made) while still
 * removing anything that can run script.
 */
class RichTextPurifierTest extends TestCase
{
    private function clean(string $html): string
    {
        return Purifier::clean($html, 'default');
    }

    /**
     * @dataProvider keptMarkup
     */
    public function test_formatting_survives(string $html, string $expected)
    {
        $this->assertStringContainsString($expected, $this->clean($html));
    }

    public static function keptMarkup(): array
    {
        return [
            'bullet list' => ['<ul><li>one</li><li>two</li></ul>', '<ul><li>one</li><li>two</li></ul>'],
            'numbered list' => ['<ol><li>one</li></ol>', '<ol><li>one</li></ol>'],
            'heading 1' => ['<h1>Title</h1>', '<h1>Title</h1>'],
            'heading 3' => ['<h3>Section</h3>', '<h3>Section</h3>'],
            'heading 6' => ['<h6>Small</h6>', '<h6>Small</h6>'],
            'blockquote' => ['<blockquote>Quoted</blockquote>', '<blockquote>'],
            'code block' => ['<pre><code>x = 1</code></pre>', '<pre><code>x = 1</code></pre>'],
            'strikethrough' => ['<p><s>old</s> <del>gone</del></p>', '<s>old</s> <del>gone</del>'],
            'super and subscript' => ['<p>x<sup>2</sup> H<sub>2</sub>O</p>', 'x<sup>2</sup> H<sub>2</sub>O'],
            'horizontal rule' => ['<p>a</p><hr><p>b</p>', '<hr'],
        ];
    }

    public function test_script_is_still_removed()
    {
        $cleaned = $this->clean(
            '<h2 onclick="alert(1)">Hi</h2><script>alert(2)</script>'
            . '<blockquote onmouseover="alert(3)">q</blockquote><a href="javascript:alert(4)">x</a>'
            . '<img src="x" onerror="alert(5)">'
        );

        $this->assertStringNotContainsString('<script', $cleaned);
        $this->assertStringNotContainsString('onclick', $cleaned);
        $this->assertStringNotContainsString('onmouseover', $cleaned);
        $this->assertStringNotContainsString('onerror', $cleaned);
        $this->assertStringNotContainsString('javascript:', $cleaned);
    }
}

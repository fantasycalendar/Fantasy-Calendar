<?php

namespace Tests\Feature\Calendar;

use App\Models\Calendar;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Images the server sends itself, or hands out as fixed URLs, live in
 * public/images (shipped with the app and synced to the assets bucket).
 */
class StaticImagePathsTest extends TestCase
{
    use RefreshDatabase;

    public function test_non_premium_calendar_images_show_the_premium_warning()
    {
        config(['app.features_enabled' => ['imagerenderer', 'stripe']]);

        $calendar = Calendar::factory()->create([
            'user_id' => User::factory()->create(['agreement_id' => 1])->id,
            'static_data' => json_decode(
                file_get_contents(base_path('database/seeders/presets/gregorian.json')),
                true
            )['static_data'],
        ]);

        $response = $this->get(route('calendars.image', ['calendar' => $calendar, 'ext' => 'png']));

        $response->assertOk();
        $this->assertSame(
            file_get_contents(public_path('images/discord/premium-warning.png')),
            $response->streamedContent()
        );
    }

    public function test_the_avatar_fallback_is_on_this_site()
    {
        $user = User::factory()->make(['email' => 'someone@example.com']);

        $this->assertSame(
            'https://unavatar.io/someone@example.com?fallback=' . asset('images/logo-accent.png'),
            $user->avatar_url
        );
    }
}

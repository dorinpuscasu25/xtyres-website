<?php

namespace Tests\Feature;

use App\Models\MarketingSubscription;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Support\MarketingConsent;
use Database\Seeders\AdminUserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use RuntimeException;
use Tests\TestCase;

class PrivacyComplianceTest extends TestCase
{
    use RefreshDatabase;

    private function orderPayload(array $marketing = []): array
    {
        $product = Product::create([
            'name' => ['ro' => 'Anvelopă test', 'ru' => 'Шина'],
            'slug' => ['ro' => 'test-'.uniqid(), 'ru' => 'test-'.uniqid()],
            'sku' => 'PRIVACY-'.uniqid(), 'price' => 500,
            'stock_quantity' => 10, 'is_active' => true,
        ]);

        return [
            'locale' => 'ru',
            'privacy_notice_version' => config('privacy.notice_version'),
            'marketing' => $marketing,
            'customer' => ['first_name' => 'Ana', 'last_name' => 'Test', 'phone' => '061116665',
                'city' => 'Chișinău', 'street' => 'Test', 'street_number' => '1'],
            'payment_method' => 'cash',
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ];
    }

    public function test_order_without_marketing_is_accepted_without_any_subscription(): void
    {
        $this->postJson('/api/storefront/orders', $this->orderPayload())->assertCreated();
        $this->assertDatabaseCount('marketing_subscriptions', 0);
        $order = Order::firstOrFail();
        $this->assertSame('ru', $order->locale);
        $this->assertSame(config('privacy.notice_version'), $order->privacy_notice_version);
        $this->assertNotNull($order->privacy_notice_presented_at);
    }

    public function test_grants_are_granular_with_encrypted_contacts_and_auditable_text(): void
    {
        $response = $this->postJson('/api/storefront/orders', $this->orderPayload(['sms' => true, 'phone' => false]));
        $response->assertCreated();
        $this->assertDatabaseCount('marketing_subscriptions', 1);
        $subscription = MarketingSubscription::firstOrFail();
        $this->assertSame('sms', $subscription->channel);
        $this->assertSame('+37361116665', $subscription->phone);
        $this->assertNotSame($subscription->phone, DB::table('marketing_subscriptions')->value('phone'));
        $this->assertNotSame($subscription->management_token, DB::table('marketing_subscriptions')->value('management_token'));
        $response->assertJsonPath('marketingTokens.sms', $subscription->management_token);
        $this->assertDatabaseHas('marketing_consent_events', [
            'action' => 'granted', 'locale' => 'ru',
            'notice_text' => MarketingConsent::notice('sms', 'ru'),
        ]);
        $this->assertCount(1, MarketingSubscription::eligible('sms')->get());
        $this->assertCount(0, MarketingSubscription::eligible('phone')->get());
    }

    public function test_withdrawal_is_idempotent_and_does_not_revoke_other_channels(): void
    {
        $response = $this->postJson('/api/storefront/orders', $this->orderPayload(['sms' => true, 'viber' => true]));
        $token = $response->json('marketingTokens.sms');
        $this->postJson('/api/storefront/marketing/withdraw', ['token' => $token])->assertOk();
        $this->postJson('/api/storefront/marketing/withdraw', ['token' => $token])->assertOk();
        $this->assertCount(0, MarketingSubscription::eligible('sms')->get());
        $this->assertCount(1, MarketingSubscription::eligible('viber')->get());
        $this->assertNull(MarketingSubscription::where('channel', 'sms')->firstOrFail()->phone);
        $this->assertSame(1, DB::table('marketing_consent_events')->where('action', 'withdrawn')->count());
        $this->assertSame('061116665', Order::firstOrFail()->customer_phone);
    }

    public function test_unchecked_later_order_does_not_reactivate_withdrawn_subscription(): void
    {
        $response = $this->postJson('/api/storefront/orders', $this->orderPayload(['sms' => true]));
        $this->postJson('/api/storefront/marketing/withdraw', ['token' => $response->json('marketingTokens.sms')])->assertOk();
        $this->postJson('/api/storefront/orders', $this->orderPayload(['sms' => false]))->assertCreated();
        $this->assertCount(0, MarketingSubscription::eligible('sms')->get());
        $this->assertDatabaseCount('marketing_consent_events', 2);
    }

    public function test_expired_grants_are_ineligible_without_waiting_for_cleanup(): void
    {
        $this->postJson('/api/storefront/orders', $this->orderPayload(['whatsapp' => true]))->assertCreated();
        $this->travel(731)->days();
        $this->assertCount(0, MarketingSubscription::eligible('whatsapp')->get());
        $this->artisan('privacy:prune --execute')->assertSuccessful();
        $this->assertNull(MarketingSubscription::firstOrFail()->phone);
        $this->assertDatabaseCount('orders', 1);
    }

    public function test_invalid_phone_rolls_back_order_and_stock(): void
    {
        $payload = $this->orderPayload(['sms' => true]);
        $payload['customer']['phone'] = 'invalid';
        $this->postJson('/api/storefront/orders', $payload)->assertUnprocessable()->assertJsonValidationErrors('customer.phone');
        $this->assertDatabaseCount('orders', 0);
        $this->assertSame(10, Product::firstOrFail()->stock_quantity);
    }

    public function test_outdated_notice_or_unknown_marketing_channel_is_rejected(): void
    {
        $payload = $this->orderPayload();
        $payload['privacy_notice_version'] = 'old';
        $this->postJson('/api/storefront/orders', $payload)->assertUnprocessable()->assertJsonValidationErrors('privacy_notice_version');
        $this->postJson('/api/storefront/orders', $this->orderPayload(['email' => true]))->assertUnprocessable();
        $this->assertDatabaseCount('orders', 0);
    }

    public function test_external_services_disabled_by_operator_cannot_be_granted(): void
    {
        config(['privacy.analytics_enabled' => false, 'privacy.maps_enabled' => false, 'privacy.advertising_enabled' => false]);
        $this->postJson('/api/storefront/privacy/choices', [
            'notice_version' => config('privacy.notice_version'), 'locale' => 'ro', 'analytics' => true, 'maps' => true, 'advertising' => true,
        ])->assertCreated()->assertJsonPath('analytics', false)->assertJsonPath('maps', false)->assertJsonPath('advertising', false);
        $record = (array) DB::table('privacy_choices')->first();
        $this->assertArrayNotHasKey('ip_address', $record);
        $this->assertDatabaseCount('privacy_choices', 1);
    }

    public function test_analytics_and_map_choices_are_independent_and_require_current_notice(): void
    {
        config(['privacy.analytics_enabled' => true, 'privacy.maps_enabled' => true]);
        $data = ['notice_version' => config('privacy.notice_version'), 'locale' => 'ro', 'analytics' => true, 'maps' => false, 'advertising' => false];
        $this->postJson('/api/storefront/privacy/choices', $data)->assertCreated()->assertJsonPath('analytics', true)->assertJsonPath('maps', false);
        $data['notice_version'] = 'old';
        $this->postJson('/api/storefront/privacy/choices', $data)->assertUnprocessable();
    }

    public function test_advertising_consent_is_separate_from_statistics_and_direct_marketing(): void
    {
        config(['privacy.advertising_enabled' => true]);
        $this->postJson('/api/storefront/privacy/choices', [
            'notice_version' => config('privacy.notice_version'), 'locale' => 'ro',
            'analytics' => false, 'maps' => false, 'advertising' => true,
        ])->assertCreated()->assertJsonPath('advertising', true)->assertJsonPath('analytics', false);
        $this->assertDatabaseCount('marketing_subscriptions', 0);
    }

    public function test_revocation_requires_secret_token_and_unauthenticated_admin_access_is_denied(): void
    {
        $this->postJson('/api/storefront/marketing/withdraw', ['token' => str_repeat('x', 64)])->assertNotFound();
        $this->postJson('/api/storefront/marketing/withdraw', ['phone' => '061116665'])->assertUnprocessable();
        $this->postJson('/api/storefront/orders', $this->orderPayload(['sms' => true]))->assertCreated();
        $subscription = MarketingSubscription::firstOrFail();
        $this->delete('/admin/orders/1/marketing/'.$subscription->id)->assertRedirect('/login');
        $this->actingAs(User::factory()->create(['is_admin' => false]))
            ->delete('/admin/orders/1/marketing/'.$subscription->id)->assertForbidden();
        $this->assertCount(1, MarketingSubscription::eligible('sms')->get());
        $this->actingAs(User::factory()->create(['is_admin' => true]))
            ->delete('/admin/orders/1/marketing/'.$subscription->id)->assertRedirect();
        $this->assertCount(0, MarketingSubscription::eligible('sms')->get());
    }

    public function test_retention_command_defaults_to_dry_run_and_preserves_orders(): void
    {
        $response = $this->postJson('/api/storefront/orders', $this->orderPayload(['sms' => true]));
        $this->postJson('/api/storefront/marketing/withdraw', ['token' => $response->json('marketingTokens.sms')])->assertOk();
        $this->postJson('/api/storefront/privacy/choices', [
            'notice_version' => config('privacy.notice_version'), 'locale' => 'ro', 'analytics' => false, 'maps' => false, 'advertising' => false,
        ])->assertCreated();
        $this->travel(731)->days();
        $this->artisan('privacy:prune')->assertSuccessful();
        $this->assertDatabaseCount('privacy_choices', 1);
        $this->assertDatabaseCount('marketing_subscriptions', 1);
        $this->artisan('privacy:prune --execute')->assertSuccessful();
        $this->assertDatabaseCount('privacy_choices', 0);
        $this->assertDatabaseCount('marketing_subscriptions', 0);
        $this->assertDatabaseCount('marketing_consent_events', 0);
        $this->assertDatabaseCount('orders', 1);
    }

    public function test_admin_seeding_rejects_the_old_default_password(): void
    {
        config(['store.admin_email' => 'admin@example.com', 'store.admin_password' => 'password']);
        try {
            $this->seed(AdminUserSeeder::class);
            $this->fail('Parola implicită nu trebuie acceptată.');
        } catch (RuntimeException) {
            $this->assertDatabaseCount('users', 0);
        }
    }

    public function test_manual_marketing_lookup_uses_normalized_phone_and_enforces_admin_access(): void
    {
        $this->withoutVite();
        $this->postJson('/api/storefront/orders', $this->orderPayload(['sms' => true]))->assertCreated();
        $this->get('/admin/marketing')->assertRedirect('/login');
        $this->actingAs(User::factory()->create(['is_admin' => false]))
            ->post('/admin/marketing/lookup', ['phone' => '+37361116665'])->assertForbidden();
        $this->actingAs(User::factory()->create(['is_admin' => true]))
            ->post('/admin/marketing/lookup', ['phone' => '+373 61 116 665'])->assertRedirect('/admin/marketing');
        $this->get('/admin/marketing')->assertOk()->assertHeader('Cache-Control', 'no-store, private')
            ->assertInertia(fn (Assert $page) => $page->component('admin/marketing/index')
                ->where('phone', '+37361116665')->has('subscriptions', 4)
                ->where('subscriptions.0.active', true)->where('subscriptions.1.active', false));
        $this->delete('/admin/marketing/'.MarketingSubscription::firstOrFail()->id)->assertRedirect('/admin/marketing');
        $this->assertCount(0, MarketingSubscription::eligible('sms')->get());
    }
}

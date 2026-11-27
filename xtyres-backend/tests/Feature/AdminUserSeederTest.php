<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\AdminUserSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use RuntimeException;
use Tests\TestCase;

class AdminUserSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_existing_admin_allows_startup_without_bootstrap_credentials(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $original = $admin->fresh()->getAttributes();
        config(['store.admin_email' => null, 'store.admin_password' => null]);

        $this->seed(AdminUserSeeder::class);

        $this->assertDatabaseCount('users', 1);
        $this->assertSame($original, $admin->fresh()->getAttributes());
    }

    public function test_existing_admin_does_not_create_another_account_when_bootstrap_config_changes(): void
    {
        $admin = User::factory()->create(['is_admin' => true]);
        $original = $admin->fresh()->getAttributes();
        config(['store.admin_email' => 'another@example.com', 'store.admin_password' => 'short']);

        $this->seed(AdminUserSeeder::class);

        $this->assertDatabaseCount('users', 1);
        $this->assertSame($original, $admin->fresh()->getAttributes());
    }

    public function test_initial_creation_followed_by_restart_preserves_the_admin_and_password(): void
    {
        config(['store.admin_email' => 'admin@example.com', 'store.admin_password' => 'Initial-Test-Password-2026']);
        $this->seed(AdminUserSeeder::class);
        $admin = User::firstOrFail();
        $original = $admin->getAttributes();
        $this->assertTrue($admin->is_admin);
        $this->assertTrue(Hash::check('Initial-Test-Password-2026', $admin->password));

        config(['store.admin_email' => null, 'store.admin_password' => null]);
        $this->seed(AdminUserSeeder::class);

        $this->assertDatabaseCount('users', 1);
        $this->assertSame($original, $admin->fresh()->getAttributes());
    }

    public function test_a_regular_user_does_not_skip_initial_admin_configuration(): void
    {
        User::factory()->create(['is_admin' => false]);
        config(['store.admin_email' => null, 'store.admin_password' => null]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('Configurați ADMIN_EMAIL');
        $this->seed(AdminUserSeeder::class);
    }
}

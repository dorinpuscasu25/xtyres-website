<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        // Startup runs this seeder on every restart, but credentials are only
        // required for the initial administrator bootstrap.
        if (User::query()->where('is_admin', true)->exists()) {
            $this->command?->info('Există deja un administrator; inițializarea a fost omisă.');

            return;
        }

        $email = config('store.admin_email');
        if (! is_string($email) || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new RuntimeException('Configurați ADMIN_EMAIL înainte de crearea administratorului.');
        }
        $user = User::query()->firstOrNew([
            'email' => $email,
        ]);

        if (! $user->exists) {
            $password = config('store.admin_password');
            if (! is_string($password) || strlen($password) < 16) {
                throw new RuntimeException('ADMIN_PASSWORD trebuie configurată explicit și să aibă minimum 16 caractere.');
            }
            $user->name = 'Admin';
            $user->password = Hash::make($password);
            $user->email_verified_at = now();
        }

        $user->is_admin = true;
        $user->save();
    }
}

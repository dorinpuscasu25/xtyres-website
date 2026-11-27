<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('privacy_notice_version')->nullable();
            $table->timestamp('privacy_notice_presented_at')->nullable();
        });

        Schema::create('privacy_choices', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('notice_version');
            $table->string('locale', 2);
            $table->boolean('analytics');
            $table->boolean('advertising');
            $table->boolean('maps');
            $table->timestamp('created_at')->index();
        });

        Schema::create('marketing_subscriptions', function (Blueprint $table) {
            $table->id();
            $table->char('contact_hash', 64)->index();
            $table->text('phone')->nullable();
            $table->string('channel', 20);
            $table->char('token_hash', 64)->unique();
            $table->text('management_token');
            $table->timestamp('granted_at');
            $table->timestamp('expires_at')->index();
            $table->timestamp('withdrawn_at')->nullable()->index();
            $table->unique(['contact_hash', 'channel']);
            $table->timestamps();
        });

        Schema::create('marketing_consent_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('marketing_subscription_id')->constrained()->cascadeOnDelete();
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action', 20);
            $table->string('notice_version');
            $table->string('locale', 2);
            $table->text('notice_text');
            $table->timestamp('created_at')->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('marketing_consent_events');
        Schema::dropIfExists('marketing_subscriptions');
        Schema::dropIfExists('privacy_choices');
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['privacy_notice_version', 'privacy_notice_presented_at']);
        });
    }
};

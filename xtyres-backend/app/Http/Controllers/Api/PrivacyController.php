<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MarketingSubscription;
use App\Support\MarketingConsent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class PrivacyController extends Controller
{
    public function choices(Request $request): JsonResponse
    {
        $data = $request->validate([
            'notice_version' => ['required', Rule::in([config('privacy.notice_version')])],
            'locale' => ['required', Rule::in(['ro', 'ru'])],
            'analytics' => ['required', 'boolean'],
            'advertising' => ['required', 'boolean'],
            'maps' => ['required', 'boolean'],
        ]);
        $id = (string) Str::uuid();
        $data['advertising'] = $data['advertising'] && config('privacy.advertising_enabled');
        $data['analytics'] = $data['analytics'] && config('privacy.analytics_enabled');
        $data['maps'] = $data['maps'] && config('privacy.maps_enabled');
        // No IP address, user-agent, fingerprint or customer association is retained.
        DB::table('privacy_choices')->insert([...$data, 'id' => $id, 'created_at' => now()]);

        return response()->json(['id' => $id, ...$data, 'created_at' => now()->toIso8601String()], 201)
            ->header('Cache-Control', 'no-store');
    }

    public function lookup(Request $request): JsonResponse
    {
        $subscription = $this->subscription($request);

        return response()->json([
            'channel' => $subscription->channel,
            'active' => $subscription->withdrawn_at === null && $subscription->expires_at->isFuture(),
            'expires_at' => $subscription->expires_at->toIso8601String(),
        ])->header('Cache-Control', 'no-store');
    }

    public function withdraw(Request $request, MarketingConsent $consent): JsonResponse
    {
        $subscription = $this->subscription($request);
        $consent->withdraw($subscription, 'ro');

        return response()->json(['withdrawn' => true])->header('Cache-Control', 'no-store');
    }

    private function subscription(Request $request): MarketingSubscription
    {
        $data = $request->validate(['token' => ['required', 'string', 'size:64']]);

        return MarketingSubscription::query()->where('token_hash', hash('sha256', $data['token']))->firstOrFail();
    }
}

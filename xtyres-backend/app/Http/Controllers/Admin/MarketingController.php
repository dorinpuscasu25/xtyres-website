<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\MarketingSubscription;
use App\Support\MarketingConsent;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class MarketingController extends Controller
{
    public function index(Request $request): Response
    {
        return $this->render($request->session()->get('marketing_lookup_phone'));
    }

    public function lookup(Request $request): RedirectResponse
    {
        $data = $request->validate(['phone' => ['required', 'string', 'max:60']]);
        $phone = MarketingConsent::normalizePhone($data['phone']);
        if (! preg_match('/^\+[1-9]\d{7,14}$/', $phone)) {
            throw ValidationException::withMessages(['phone' => 'Introduceți un număr de telefon valid.']);
        }

        // POST keeps telephone numbers out of navigation URLs and access-log queries.
        return to_route('admin.marketing.index')->with('marketing_lookup_phone', $phone);
    }

    public function withdraw(MarketingSubscription $subscription, MarketingConsent $consent): RedirectResponse
    {
        $consent->withdraw($subscription, 'ro');

        return to_route('admin.marketing.index')->with('success', 'Acordul a fost retras. Nu mai contactați persoana pe acest canal pentru oferte.');
    }

    private function render(?string $phone = null): Response
    {
        $existing = $phone === null ? collect() : MarketingSubscription::query()
            ->where('contact_hash', MarketingConsent::contactHash($phone))->get()->keyBy('channel');

        $response = Inertia::render('admin/marketing/index', [
            'phone' => $phone,
            'subscriptions' => $phone === null ? [] : collect(MarketingConsent::CHANNELS)->map(function (string $channel) use ($existing) {
                $subscription = $existing->get($channel);

                return [
                    'id' => $subscription?->id,
                    'channel' => $channel,
                    'status' => ! $subscription ? 'Fără acord' : ($subscription->withdrawn_at ? 'Retras' : ($subscription->expires_at->isPast() ? 'Expirat' : 'Activ')),
                    'active' => $subscription && $subscription->withdrawn_at === null && $subscription->expires_at->isFuture(),
                    'expires_at' => $subscription?->expires_at->toIso8601String(),
                    'management_url' => $subscription ? rtrim(config('store.frontend_url'), '/').'/marketing-preferences#token='.$subscription->management_token : null,
                ];
            })->all(),
        ])->toResponse(request());
        $response->headers->set('Cache-Control', 'no-store, private');

        return $response;
    }
}

<?php

namespace App\Support;

use App\Models\MarketingSubscription;
use App\Models\Order;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MarketingConsent
{
    public const CHANNELS = ['sms', 'phone', 'whatsapp', 'viber'];

    public static function normalizePhone(string $phone): string
    {
        $digits = preg_replace('/\D/', '', $phone);
        if (preg_match('/^0\d{8}$/', $digits)) {
            $digits = '373'.substr($digits, 1);
        } elseif (preg_match('/^\d{8}$/', $digits)) {
            $digits = '373'.$digits;
        }

        return '+'.$digits;
    }

    public static function contactHash(string $phone): string
    {
        return hash_hmac('sha256', self::normalizePhone($phone), config('app.key'));
    }

    public static function notice(string $channel, string $locale): string
    {
        $label = ['sms' => 'SMS', 'phone' => $locale === 'ru' ? 'телефонным звонкам' : 'apeluri telefonice', 'whatsapp' => 'WhatsApp', 'viber' => 'Viber'][$channel];

        return $locale === 'ru'
            ? "Хочу получать предложения XTyres от CODRU CREATIV S.R.L. по {$label} на указанный номер. Согласие добровольное, не влияет на заказ и может быть отозвано в любой момент бесплатно через ссылку управления рассылкой или по ".config('privacy.contact_email').'.'
            : "Doresc oferte XTyres de la CODRU CREATIV S.R.L. prin {$label}, la numărul indicat. Acordul este opțional, nu condiționează comanda și poate fi retras oricând, gratuit, prin linkul de gestionare a marketingului sau la ".config('privacy.contact_email').'.';
    }

    public function grant(Order $order, array $choices): array
    {
        $tokens = [];
        foreach (self::CHANNELS as $channel) {
            // An unchecked box is not a new grant and does not change an earlier choice.
            if (! ($choices[$channel] ?? false)) {
                continue;
            }
            $phone = self::normalizePhone($order->customer_phone);
            if (! preg_match('/^\+[1-9]\d{7,14}$/', $phone)) {
                throw ValidationException::withMessages(['customer.phone' => 'Indicați un număr de telefon valid pentru marketing.']);
            }
            $subscription = MarketingSubscription::firstOrNew([
                'contact_hash' => self::contactHash($phone),
                'channel' => $channel,
            ]);
            if (! $subscription->exists) {
                $subscription->management_token = Str::random(64);
                $subscription->token_hash = hash('sha256', $subscription->management_token);
            }
            $subscription->fill([
                'phone' => $phone,
                'granted_at' => now(),
                'expires_at' => now()->addDays(config('privacy.marketing_days')),
                'withdrawn_at' => null,
            ])->save();
            $this->record($subscription, 'granted', $order->locale, $order->id);
            $tokens[$channel] = $subscription->management_token;
        }

        return $tokens;
    }

    public function record(MarketingSubscription $subscription, string $action, string $locale, ?int $orderId = null): void
    {
        DB::table('marketing_consent_events')->insert([
            'marketing_subscription_id' => $subscription->id,
            'order_id' => $orderId,
            'action' => $action,
            'notice_version' => config('privacy.notice_version'),
            'locale' => $locale,
            'notice_text' => self::notice($subscription->channel, $locale),
            'created_at' => now(),
        ]);
    }

    public function withdraw(MarketingSubscription $subscription, string $locale): void
    {
        DB::transaction(function () use ($subscription, $locale): void {
            $subscription = MarketingSubscription::query()->lockForUpdate()->findOrFail($subscription->id);
            if ($subscription->withdrawn_at === null) {
                $subscription->update(['withdrawn_at' => now(), 'phone' => null]);
                $this->record($subscription, 'withdrawn', $locale);
            }
        });
    }
}

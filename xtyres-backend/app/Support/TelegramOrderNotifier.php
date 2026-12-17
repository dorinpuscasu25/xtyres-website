<?php

namespace App\Support;

use App\Models\Order;
use App\Models\OrderItem;
use Illuminate\Support\Facades\Log;
use Telegram\Bot\Api;
use Telegram\Bot\Exceptions\TelegramResponseException;
use Telegram\Bot\HttpClients\HttpClientInterface;
use Throwable;

class TelegramOrderNotifier
{
    private const CONNECT_TIMEOUT_SECONDS = 10;

    private const REQUEST_TIMEOUT_SECONDS = 10;

    private const MAX_ATTEMPTS = 3;

    public function sendNewOrderNotification(Order $order): void
    {
        if (! config('services.telegram.enabled') || ! config('services.telegram.bot_token') || ! config('services.telegram.chat_id')) {
            return;
        }

        foreach ($this->payloads($order->loadMissing('items')) as $payload) {
            if (! $this->sendPayload($order, $payload)) {
                return;
            }
        }
    }

    private function sendPayload(Order $order, array $payload): bool
    {
        for ($attempt = 1; $attempt <= self::MAX_ATTEMPTS; $attempt++) {
            try {
                $message = $this->createTelegramApi()->sendMessage($payload);

                Log::info('Telegram notification sent.', [
                    'order_id' => $order->id,
                    'order_number' => $order->order_number,
                    'chat_id' => config('services.telegram.chat_id'),
                    'telegram_message_id' => $message->messageId,
                ]);

                return true;
            } catch (TelegramResponseException $exception) {
                if ($attempt < self::MAX_ATTEMPTS && $this->shouldRetry($exception->getHttpStatusCode())) {
                    continue;
                }

                Log::error('Telegram notification failed.', [
                    'order_id' => $order->id,
                    'order_number' => $order->order_number,
                    'chat_id' => config('services.telegram.chat_id'),
                    'status' => $exception->getHttpStatusCode(),
                ]);

                return false;
            } catch (Throwable $exception) {
                if ($attempt < self::MAX_ATTEMPTS) {
                    continue;
                }

                Log::error('Telegram notification exception.', [
                    'order_id' => $order->id,
                    'order_number' => $order->order_number,
                    'chat_id' => config('services.telegram.chat_id'),
                    'exception' => $exception::class,
                ]);

                return false;
            }
        }

        return false;
    }

    protected function createTelegramApi(): Api
    {
        return tap(new Api(config('services.telegram.bot_token'), false, $this->resolveHttpClientHandler()), function (Api $telegram): void {
            $telegram->setTimeOut(self::REQUEST_TIMEOUT_SECONDS);
            $telegram->setConnectTimeOut(self::CONNECT_TIMEOUT_SECONDS);
        });
    }

    protected function resolveHttpClientHandler(): ?HttpClientInterface
    {
        return null;
    }

    private function shouldRetry(?int $statusCode): bool
    {
        return $statusCode === null || $statusCode === 429 || $statusCode >= 500;
    }

    private function payloads(Order $order): array
    {
        return array_map(fn (string $message) => [
            'chat_id' => config('services.telegram.chat_id'),
            'text' => $message,
            'parse_mode' => 'HTML',
            'disable_web_page_preview' => true,
        ], $this->splitMessage($order));
    }

    private function buildMessage(Order $order): string
    {
        $items = $order->items
            ->map(fn (OrderItem $item) => $this->buildItemLine($item, $order->locale, $order->currency))
            ->implode("\n");

        $lines = [
            '<b>Comanda noua</b>',
            '<b>Număr:</b> '.$this->escape($order->order_number),
            '<b>Client:</b> '.$this->escape($order->customer_name),
            '<b>Telefon:</b> '.$this->escape($order->customer_phone),
            '<b>Email:</b> '.$this->escape($order->customer_email ?: '—'),
            '<b>Adresă:</b> '.$this->escape($this->formatAddress($order)),
            '<b>Plată:</b> '.$this->escape(strtoupper($order->payment_method)),
            '<b>Total:</b> '.$this->formatMoney((float) $order->total).' '.$this->escape($order->currency),
            '<b>Limbă:</b> '.$this->escape(strtoupper($order->locale)),
            '',
            '<b>Produse:</b>',
            $items !== '' ? $items : '—',
        ];

        if (filled($order->note)) {
            $lines[] = '';
            $lines[] = '<b>Notă client:</b> '.$this->escape((string) $order->note);
        }

        return implode("\n", $lines);
    }

    private function buildItemLine(OrderItem $item, string $locale, string $currency): string
    {
        $name = $item->getTranslation('product_name', $locale, false)
            ?: $item->getTranslation('product_name', 'ro', false)
            ?: $item->sku
            ?: 'Produs fără nume';

        $line = '• '.$this->escape($name).' x'.$item->quantity.' - '.$this->formatMoney((float) $item->total_price).' '.$this->escape($currency);

        if (! empty($item->sku)) {
            $line .= ' (SKU: '.$this->escape((string) $item->sku).')';
        }

        return $line;
    }

    private function formatAddress(Order $order): string
    {
        return implode(', ', array_filter([
            $order->city,
            trim($order->street.' '.$order->street_number),
            $order->postal_code,
        ], fn (?string $part) => filled($part)));
    }

    private function formatMoney(float $amount): string
    {
        return number_format($amount, 2, '.', '');
    }

    private function splitMessage(Order $order): array
    {
        $messages = [];
        $current = '';
        $header = "<b>Comanda noua</b>\n<b>Număr:</b> ".$this->escape($order->order_number);

        foreach (explode("\n", $this->buildMessage($order)) as $line) {
            // Keep HTML tags and entities intact. Split unusually long values as plain text.
            $parts = $this->messageLength($line) > 3500
                ? array_map($this->escape(...), mb_str_split($this->plainText($line), 1700))
                : [$line];

            foreach ($parts as $part) {
                $candidate = $current === '' ? $part : $current."\n".$part;

                // Telegram limits each message to 4096 characters after parsing entities.
                if ($this->messageLength($candidate) > 4000) {
                    $messages[] = $current;
                    $current = $header."\n".$part;
                } else {
                    $current = $candidate;
                }
            }
        }

        $messages[] = $current;

        return $messages;
    }

    private function plainText(string $message): string
    {
        return html_entity_decode(strip_tags($message), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }

    private function messageLength(string $message): int
    {
        // Count UTF-16 units conservatively, including emoji represented by surrogate pairs.
        return intdiv(strlen(mb_convert_encoding($this->plainText($message), 'UTF-16LE', 'UTF-8')), 2);
    }

    private function escape(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}

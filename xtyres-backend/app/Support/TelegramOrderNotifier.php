<?php

namespace App\Support;

use App\Models\Order;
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
        $payload = $this->payload($order);

        for ($attempt = 1; $attempt <= self::MAX_ATTEMPTS; $attempt++) {
            try {
                $message = $this->createTelegramApi()->sendMessage($payload);

                Log::info('Telegram notification sent.', [
                    'order_id' => $order->id,
                    'order_number' => $order->order_number,
                    'chat_id' => config('services.telegram.chat_id'),
                    'telegram_message_id' => $message->messageId,
                ]);

                return;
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

                return;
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

                return;
            }
        }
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

    private function payload(Order $order): array
    {
        return [
            'chat_id' => config('services.telegram.chat_id'),
            'text' => $this->buildMessage($order),
            'parse_mode' => 'HTML',
            'disable_web_page_preview' => true,
        ];
    }

    private function buildMessage(Order $order): string
    {
        // The reference is pseudonymous. Customer details remain in the protected admin.
        return "<b>Comanda noua</b>\n<b>Număr:</b> ".$this->escape($order->order_number)
            ."\nConsultați detaliile în panoul de administrare securizat.";
    }

    private function escape(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}

<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Support\TelegramOrderNotifier;
use GuzzleHttp\Promise\PromiseInterface;
use GuzzleHttp\Psr7\Response;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Psr\Http\Message\ResponseInterface;
use Telegram\Bot\HttpClients\HttpClientInterface;
use Tests\TestCase;

class StorefrontOrderTelegramNotificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.telegram.enabled' => true, 'services.telegram.bot_token' => '123456:TEST_TOKEN', 'services.telegram.chat_id' => '-100123456']);
    }

    public function test_new_orders_are_sent_to_telegram(): void
    {
        $httpClient = new RecordingTelegramHttpClient([
            [
                'status' => 200,
                'body' => [
                    'ok' => true,
                    'result' => [
                        'message_id' => 987,
                    ],
                ],
            ],
        ]);

        $this->app->instance(
            TelegramOrderNotifier::class,
            new class($httpClient) extends TelegramOrderNotifier
            {
                public function __construct(
                    private readonly HttpClientInterface $httpClient,
                ) {}

                protected function resolveHttpClientHandler(): ?HttpClientInterface
                {
                    return $this->httpClient;
                }
            }
        );

        $product = $this->createProduct();

        $response = $this->postJson('/api/storefront/orders?locale=ro', [
            'privacy_notice_version' => config('privacy.notice_version'),
            'customer' => [
                'first_name' => 'Ion',
                'last_name' => 'Popescu',
                'email' => 'ion@example.com',
                'phone' => '+37360000000',
                'city' => 'Chișinău',
                'street' => 'Ștefan cel Mare',
                'street_number' => '10A',
                'postal_code' => 'MD-2001',
            ],
            'payment_method' => 'cash',
            'note' => 'Sunați înainte de livrare',
            'items' => [
                [
                    'product_id' => $product->id,
                    'quantity' => 2,
                ],
            ],
        ]);

        $response->assertCreated();

        $this->assertCount(1, $httpClient->requests);

        $request = $httpClient->requests[0];
        $data = $request['options']['form_params'] ?? [];

        $this->assertSame(
            'https://api.telegram.org/bot123456:TEST_TOKEN/sendMessage',
            $request['url']
        );
        $this->assertSame('POST', $request['method']);
        $this->assertSame('-100123456', $data['chat_id'] ?? null);
        $this->assertSame('HTML', $data['parse_mode'] ?? null);
        $this->assertTrue($data['disable_web_page_preview'] ?? false);
        $this->assertStringContainsString('Comanda noua', (string) ($data['text'] ?? ''));
        $this->assertSame(implode("\n", [
            '<b>Comanda noua</b>',
            '<b>Număr:</b> '.$response->json('order.orderNumber'),
            '<b>Client:</b> Ion Popescu',
            '<b>Telefon:</b> +37360000000',
            '<b>Email:</b> ion@example.com',
            '<b>Adresă:</b> Chișinău, Ștefan cel Mare 10A, MD-2001',
            '<b>Plată:</b> CASH',
            '<b>Total:</b> 3000.00 MDL',
            '<b>Limbă:</b> RO',
            '',
            '<b>Produse:</b>',
            '• Baterie Test 70Ah x2 - 3000.00 MDL (SKU: TEST-ORDER-001)',
            '',
            '<b>Notă client:</b> Sunați înainte de livrare',
        ]), $data['text'] ?? null);
    }

    public function test_order_is_still_created_when_telegram_returns_an_error(): void
    {
        $httpClient = new RecordingTelegramHttpClient([
            [
                'status' => 400,
                'body' => [
                    'ok' => false,
                    'error_code' => 400,
                    'description' => 'Bad Request: chat not found',
                ],
            ],
        ]);

        $this->app->instance(
            TelegramOrderNotifier::class,
            new class($httpClient) extends TelegramOrderNotifier
            {
                public function __construct(
                    private readonly HttpClientInterface $httpClient,
                ) {}

                protected function resolveHttpClientHandler(): ?HttpClientInterface
                {
                    return $this->httpClient;
                }
            }
        );

        $product = $this->createProduct();

        $response = $this->postJson('/api/storefront/orders?locale=ro', [
            'privacy_notice_version' => config('privacy.notice_version'),
            'customer' => [
                'first_name' => 'Ana',
                'last_name' => 'Ionescu',
                'email' => 'ana@example.com',
                'phone' => '+37361111111',
                'city' => 'Bălți',
                'street' => 'Independenței',
                'street_number' => '5',
            ],
            'payment_method' => 'card',
            'items' => [
                [
                    'product_id' => $product->id,
                    'quantity' => 1,
                ],
            ],
        ]);

        $response->assertCreated();

        $this->assertCount(1, $httpClient->requests);
        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseHas('orders', [
            'customer_first_name' => 'Ana',
            'customer_last_name' => 'Ionescu',
        ]);
    }

    public function test_order_details_are_escaped_and_optional_fields_and_translations_are_supported(): void
    {
        $httpClient = new RecordingTelegramHttpClient([
            ['body' => ['ok' => true, 'result' => ['message_id' => 1]]],
        ]);
        $notifier = $this->notifierWithClient($httpClient);
        $order = $this->notificationOrder([
            'locale' => 'ru',
            'customer_first_name' => 'Ion <admin>',
            'customer_last_name' => 'Popescu & Fiu',
            'street' => 'Strada <principală>',
            'note' => 'Sună & confirmă <ora>',
        ]);
        $order->setRelation('items', new Collection([
            new OrderItem([
                'product_name' => ['ro' => 'Anvelopă RO', 'ru' => 'Шина <тест> & комплект'],
                'sku' => 'SKU<&>',
                'quantity' => 2,
                'total_price' => 3000,
            ]),
            new OrderItem([
                'product_name' => ['ro' => 'Produs doar în română'],
                'quantity' => 1,
                'total_price' => 0,
            ]),
        ]));

        $notifier->sendNewOrderNotification($order);

        $this->assertCount(1, $httpClient->requests);
        $text = $httpClient->requests[0]['options']['form_params']['text'];
        $this->assertStringContainsString('<b>Client:</b> Ion &lt;admin&gt; Popescu &amp; Fiu', $text);
        $this->assertStringContainsString('<b>Email:</b> —', $text);
        $this->assertStringContainsString('<b>Adresă:</b> Chișinău, Strada &lt;principală&gt; 10A', $text);
        $this->assertStringContainsString('<b>Limbă:</b> RU', $text);
        $this->assertStringContainsString('• Шина &lt;тест&gt; &amp; комплект x2 - 3000.00 MDL (SKU: SKU&lt;&amp;&gt;)', $text);
        $this->assertStringContainsString('• Produs doar în română x1 - 0.00 MDL', $text);
        $this->assertStringContainsString('<b>Notă client:</b> Sună &amp; confirmă &lt;ora&gt;', $text);

        $order->note = null;
        $notifier->sendNewOrderNotification($order);
        $this->assertStringNotContainsString('Notă client:', $httpClient->requests[1]['options']['form_params']['text']);
    }

    public function test_long_orders_are_sent_in_complete_messages_within_the_telegram_limit(): void
    {
        $httpClient = new RecordingTelegramHttpClient([
            ['body' => ['ok' => true, 'result' => ['message_id' => 1]]],
        ]);
        $order = $this->notificationOrder(['note' => str_repeat('Livrare 🚗 & <confirmare> ', 70)]);
        $items = [];

        for ($i = 1; $i <= 50; $i++) {
            $items[] = new OrderItem([
                'product_name' => ['ro' => 'Anvelopă '.$i.' '.str_repeat('🚗 & <test> ', 12)],
                'sku' => 'SKU-'.$i,
                'quantity' => 2,
                'total_price' => 3000,
            ]);
        }

        $order->setRelation('items', new Collection($items));
        $this->notifierWithClient($httpClient)->sendNewOrderNotification($order);

        $this->assertGreaterThan(1, count($httpClient->requests));
        $messages = array_map(fn (array $request) => $request['options']['form_params']['text'], $httpClient->requests);

        foreach ($messages as $message) {
            $plainText = html_entity_decode(strip_tags($message), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            $length = intdiv(strlen(mb_convert_encoding($plainText, 'UTF-16LE', 'UTF-8')), 2);
            $this->assertLessThanOrEqual(4096, $length);
            $this->assertStringContainsString('<b>Număr:</b> '.$order->order_number, $message);
        }

        $allMessages = implode("\n", $messages);

        for ($i = 1; $i <= 50; $i++) {
            $this->assertSame(1, substr_count($allMessages, '(SKU: SKU-'.$i.')'));
        }

        $this->assertStringContainsString(htmlspecialchars($order->note, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'), $allMessages);
    }

    private function notifierWithClient(HttpClientInterface $httpClient): TelegramOrderNotifier
    {
        return new class($httpClient) extends TelegramOrderNotifier
        {
            public function __construct(private readonly HttpClientInterface $httpClient) {}

            protected function resolveHttpClientHandler(): ?HttpClientInterface
            {
                return $this->httpClient;
            }
        };
    }

    private function notificationOrder(array $attributes = []): Order
    {
        return new Order(array_merge([
            'order_number' => 'XT-20261217-00168',
            'locale' => 'ro',
            'customer_first_name' => 'Ion',
            'customer_last_name' => 'Popescu',
            'customer_phone' => '+37360000000',
            'customer_email' => null,
            'city' => 'Chișinău',
            'street' => 'Ștefan cel Mare',
            'street_number' => '10A',
            'postal_code' => null,
            'payment_method' => 'cash',
            'currency' => 'MDL',
            'total' => 3000,
        ], $attributes));
    }

    private function createProduct(): Product
    {
        return Product::create([
            'name' => [
                'ro' => 'Baterie Test 70Ah',
                'ru' => 'Тестовый аккумулятор 70Ah',
            ],
            'slug' => [
                'ro' => 'baterie-test-70ah',
                'ru' => 'test-batareya-70ah',
            ],
            'short_description' => [
                'ro' => 'Produs pentru test.',
                'ru' => 'Товар для теста.',
            ],
            'description' => [
                'ro' => 'Descriere test.',
                'ru' => 'Тестовое описание.',
            ],
            'sku' => 'TEST-ORDER-001',
            'price' => 1500,
            'stock_quantity' => 10,
            'is_active' => true,
            'is_featured' => false,
            'sort_order' => 1,
        ]);
    }
}

final class RecordingTelegramHttpClient implements HttpClientInterface
{
    public array $requests = [];

    private int $timeout = 30;

    private int $connectTimeout = 10;

    private int $responseIndex = 0;

    /**
     * @param  list<array{status?: int, body?: array<string, mixed>}>  $responses
     */
    public function __construct(
        private readonly array $responses,
    ) {}

    public function send(
        string $url,
        string $method,
        array $headers = [],
        array $options = [],
        bool $isAsyncRequest = false
    ): ResponseInterface|PromiseInterface|null {
        $this->requests[] = [
            'url' => $url,
            'method' => $method,
            'headers' => $headers,
            'options' => $options,
            'is_async_request' => $isAsyncRequest,
        ];

        $response = $this->responses[min($this->responseIndex, count($this->responses) - 1)] ?? [];
        $this->responseIndex++;

        return new Response(
            $response['status'] ?? 200,
            ['Content-Type' => 'application/json'],
            json_encode($response['body'] ?? ['ok' => true], JSON_THROW_ON_ERROR)
        );
    }

    public function getTimeOut(): int
    {
        return $this->timeout;
    }

    public function setTimeOut(int $timeOut): static
    {
        $this->timeout = $timeOut;

        return $this;
    }

    public function getConnectTimeOut(): int
    {
        return $this->connectTimeout;
    }

    public function setConnectTimeOut(int $connectTimeOut): static
    {
        $this->connectTimeout = $connectTimeOut;

        return $this;
    }
}

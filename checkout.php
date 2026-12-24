<?php
// checkout.php — Square Checkout API (Sandbox & Production)
header('Content-Type: application/json; charset=utf-8');

$configFile = __DIR__ . '/square-config.php';
if (!file_exists($configFile)) {
  http_response_code(500);
  echo json_encode(['error' => 'square-config.php is missing on the server.']);
  exit;
}

$config = require $configFile;
$isSandbox = ($config['environment'] ?? 'production') === 'sandbox';
$apiUrl = $isSandbox
  ? 'https://connect.squareupsandbox.com/v2/online-checkout/payment-links'
  : 'https://connect.squareup.com/v2/online-checkout/payment-links';

if (isset($_GET['debug'])) {
  $token = (string)($config['access_token'] ?? '');
  $loc   = (string)($config['location_id'] ?? '');
  echo json_encode([
    'environment'      => $isSandbox ? 'sandbox' : 'production',
    'api_url'          => $apiUrl,
    'token_loaded'     => $token !== '',
    'token_length'     => strlen($token),
    'token_prefix'     => substr($token, 0, 4), // e.g. "EAAA"
    'token_whitespace' => ($token !== trim($token)),
    'location_loaded'  => $loc !== '',
    'location_prefix'  => substr($loc, 0, 4),
  ], JSON_PRETTY_PRINT);
  exit;
}

$raw = file_get_contents('php://input');
$data = json_decode($raw, true);
$items = $data['items'] ?? [];
$fulfillment = ($data['fulfillment'] ?? 'shipping') === 'pickup' ? 'pickup' : 'shipping';

if (!is_array($items) || count($items) === 0) {
  http_response_code(400);
  echo json_encode(['error' => 'Cart is empty.']);
  exit;
}

$lineItems = [];
$subtotalCents = 0;

foreach ($items as $item) {
  $title = trim((string)($item['title'] ?? 'Artwork'));
  $framed = !empty($item['framed']);
  $qty = max(1, min(50, (int)($item['qty'] ?? 1)));

  $unitCents = $framed ? 3500 : 2500; // $35 framed, $25 unframed
  $subtotalCents += $unitCents * $qty;

  $lineItems[] = [
    'name' => $title . ($framed ? ' (8x10" Glass Frame)' : ' (8x10" Unframed)'),
    'quantity' => (string)$qty,
    'base_price_money' => [
      'amount' => $unitCents,
      'currency' => 'USD',
    ],
  ];
}

if ($fulfillment === 'shipping' && $subtotalCents < 7500) {
  $lineItems[] = [
    'name' => 'Flat-Rate Shipping',
    'quantity' => '1',
    'base_price_money' => [
      'amount' => 1500,
      'currency' => 'USD',
    ],
  ];
}

$payload = [
  'idempotency_key' => bin2hex(random_bytes(16)),
  'order' => [
    'location_id' => $config['location_id'],
    'line_items' => $lineItems,
  ],
  'checkout_options' => [
    'ask_for_shipping_address' => ($fulfillment === 'shipping'),
    'redirect_url' => 'https://coloradoartwork.com/?order=thanks',
  ],
];

$ch = curl_init($apiUrl);
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_HTTPHEADER => [
    'Square-Version: 2024-01-18',
    'Authorization: Bearer ' . $config['access_token'],
    'Content-Type: application/json',
  ],
  CURLOPT_POSTFIELDS => json_encode($payload),
]);

$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

$result = json_decode($response, true);
if ($httpCode >= 200 && $httpCode < 300 && !empty($result['payment_link']['url'])) {
  echo json_encode(['url' => $result['payment_link']['url']]);
} else {
  http_response_code(500);
  echo json_encode(['error' => 'Could not create Square checkout link.', 'details' => $result['errors'] ?? $response]);
}

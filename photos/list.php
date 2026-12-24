<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

$allowed = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
$items = [];

foreach (scandir(__DIR__) as $f) {
  if ($f === '.' || $f === '..') continue;
  $path = __DIR__ . '/' . $f;
  if (!is_file($path)) continue;

  $ext = strtolower(pathinfo($f, PATHINFO_EXTENSION));
  if (in_array($ext, $allowed, true)) {
    $items[] = [
      'file' => $f,
      'v' => filemtime($path)
    ];
  }
}

usort($items, fn($a, $b) => strcasecmp($a['file'], $b['file']));
echo json_encode($items);

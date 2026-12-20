<?php
header('Content-Type: application/json');
$files = array_values(array_filter(scandir(__DIR__), function($f) {
  return preg_match('/\.(jpe?g|png|webp)$/i', $f);
}));
echo json_encode($files);
<?php
header('Content-Type: application/json');
$files = glob(__DIR__ . '/*.svg');
$out = [];
if ($files) {
  sort($files, SORT_NATURAL | SORT_FLAG_CASE);
  foreach ($files as $file) {
    $out[] = basename($file);
  }
}
echo json_encode($out);

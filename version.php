<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

$count = trim((string)@shell_exec('git rev-list --count HEAD 2>/dev/null'));
echo json_encode(['version' => is_numeric($count) ? 'v0.' . $count : 'v0.dev']);

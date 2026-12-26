<?php
/* Nhận lịch dịch từ Apps Script (LichDich), ghi lại cho lich-dich.php đọc.
   Chỉ nhận yêu cầu ký HMAC-SHA256 bằng khoá trong sua-nhanh-khoa.php (khoá không nằm trong repo).
   Dữ liệu ghi ra ngoài public_html, không có đường dẫn web nào tới được. */

require __DIR__ . '/lich-dich-kho.php';

const MAX_BODY_BYTES = 1000000;
const MAX_CLOCK_SKEW = 300;
const CHANGE_DAYS = 7;
const MAX_CHANGES = 30;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

function reply($status, $data) {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') reply(405, ['ok' => false, 'error' => 'method']);
$keyFile = __DIR__ . '/sua-nhanh-khoa.php';
$key = is_file($keyFile) ? (include $keyFile) : '';
if (!is_string($key) || strlen($key) < 32) reply(503, ['ok' => false, 'error' => 'chua-co-khoa']);

$body = file_get_contents('php://input', false, null, 0, MAX_BODY_BYTES + 1);
if ($body === false || strlen($body) > MAX_BODY_BYTES) reply(413, ['ok' => false, 'error' => 'qua-lon']);
if (!hash_equals(hash_hmac('sha256', $body, $key), strtolower($_SERVER['HTTP_X_SIGNATURE'] ?? ''))) reply(403, ['ok' => false, 'error' => 'sai-chu-ky']);
$request = json_decode($body, true);
if (!isset($request['ts'], $request['lich_dich']) || !is_array($request['lich_dich']) || !$request['lich_dich']) reply(400, ['ok' => false, 'error' => 'sai-dinh-dang']);
if (abs(time() - (int) $request['ts']) > MAX_CLOCK_SKEW) reply(403, ['ok' => false, 'error' => 'het-han']);

/* Chỉ giữ đúng các trường trang dùng. */
function text($value, $max) {
    preg_match('/^.{0,' . $max . '}/us', trim(is_scalar($value) ? (string) $value : ''), $match);
    return $match[0] ?? '';
}
function clean_person($person) {
    $shows = [];
    foreach (array_slice(is_array($person['bo'] ?? null) ? $person['bo'] : [], 0, 100) as $show) {
        $episodes = [];
        foreach (array_slice(is_array($show['tap'] ?? null) ? $show['tap'] : [], 0, 300) as $ep) {
            if (!preg_match('/^\d{4}-\d\d-\d\d$/', $ep['han'] ?? '')) continue;
            $mat = in_array($ep['mat'] ?? '', ['co', 'tam', 'chua'], true) ? $ep['mat'] : '?';
            $episodes[] = ['so' => text($ep['so'] ?? '', 20), 'han' => $ep['han'], 'nop' => !empty($ep['nop']), 'mat' => $mat];
        }
        $link = text($show['syn'] ?? '', 300);
        if (!preg_match('~^https://(drive|docs)\.google\.com/[\w/?=&#.-]+$~', $link)) $link = '';
        $shows[] = ['ten' => text($show['ten'] ?? '', 200), 'syn' => $link, 'tap' => $episodes];
    }
    return ['ten' => text($person['ten'] ?? '', 40), 'bo' => $shows];
}

/* So với lần trước để báo dịch giả: có material, đổi hạn, thêm bộ. */
function find_changes($old, $new, $now) {
    $known = [];
    foreach ($old['bo'] as $show) {
        $known[$show['ten']] = [];
        foreach ($show['tap'] as $ep) $known[$show['ten']][$ep['so']] = $ep;
    }
    $changes = [];
    foreach ($new['bo'] as $show) {
        if (!isset($known[$show['ten']])) {
            $changes[] = ['luc' => $now, 'loai' => 'bo', 'bo' => $show['ten']];
            continue;
        }
        foreach ($show['tap'] as $ep) {
            $before = $known[$show['ten']][$ep['so']] ?? null;
            if (!$before || $ep['nop']) continue;
            if ($before['mat'] !== $ep['mat'] && in_array($ep['mat'], ['co', 'tam'], true)) {
                $changes[] = ['luc' => $now, 'loai' => $ep['mat'], 'bo' => $show['ten'], 'so' => $ep['so']];
            }
            if ($before['han'] !== $ep['han']) {
                $changes[] = ['luc' => $now, 'loai' => 'han', 'bo' => $show['ten'], 'so' => $ep['so'], 'cu' => $before['han'], 'moi' => $ep['han']];
            }
        }
    }
    return $changes;
}

$dir = kho_dir(true);
if ($dir === '') reply(500, ['ok' => false, 'error' => 'khong-tao-duoc-thu-muc']);
$lock = fopen($dir . '/.lock', 'c');
if (!$lock || !flock($lock, LOCK_EX)) reply(500, ['ok' => false, 'error' => 'khoa-file']);

$now = time();
$old = kho_doc();
$people = [];
foreach (array_slice($request['lich_dich'], 0, 60, true) as $hash => $person) {
    if (!preg_match('/^[a-f0-9]{64}$/', (string) $hash) || !is_array($person)) continue;
    $clean = clean_person($person);
    $before = $old['nguoi'][$hash] ?? null;
    $recent = array_filter($before['doi'] ?? [], function ($c) use ($now) { return $c['luc'] > $now - CHANGE_DAYS * 86400; });
    $clean['doi'] = array_slice(array_merge($before ? find_changes($before, $clean, $now) : [], $recent), 0, MAX_CHANGES);
    $people[$hash] = $clean;
}
$saved = $people && kho_ghi(['luc' => $now, 'nguoi' => $people]);
flock($lock, LOCK_UN);
if (!$saved) reply(500, ['ok' => false, 'error' => 'khong-ghi-duoc']);
reply(200, ['ok' => true, 'count' => count($people)]);

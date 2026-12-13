<?php
/* Nhận chỉnh sửa từ app quản trị (apps-script/quan-tri) rồi ghi vào sua-nhanh/sua-nhanh.json.
   Website đọc file đó khi tải trang (js/domain/quick-edits.js), nên thay đổi hiện sau vài giây.

   Chỉ nhận yêu cầu có chữ ký HMAC-SHA256 bằng khoá bí mật. Khoá KHÔNG nằm trong repo:
   scripts/build.mjs ghi nó vào sua-nhanh-khoa.php từ secret QUAN_TRI_KEY của GitHub Actions.
   Chưa có khoá thì file này từ chối mọi yêu cầu. */

const MAX_BODY_BYTES = 200000;
const MAX_CLOCK_SKEW = 300;            // chữ ký chỉ dùng được trong 5 phút
const KEEP_SECONDS = 3 * 24 * 3600;    // bản sửa nhanh cũ hơn 3 ngày thì bỏ (đã vào data.js từ lâu)
const MAX_SHOWS = 500;
const DATA_DIR = __DIR__ . '/sua-nhanh';
const DATA_FILE = DATA_DIR . '/sua-nhanh.json';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function reply($status, $data) {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') reply(405, ['ok' => false, 'error' => 'method']);

$keyFile = __DIR__ . '/sua-nhanh-khoa.php';
$key = is_file($keyFile) ? (include $keyFile) : '';
if (!is_string($key) || strlen($key) < 32) reply(503, ['ok' => false, 'error' => 'chua-co-khoa']);

$body = file_get_contents('php://input', false, null, 0, MAX_BODY_BYTES + 1);
if ($body === false || strlen($body) > MAX_BODY_BYTES) reply(413, ['ok' => false, 'error' => 'qua-lon']);

$signature = $_SERVER['HTTP_X_SIGNATURE'] ?? '';
if (!hash_equals(hash_hmac('sha256', $body, $key), strtolower($signature))) reply(403, ['ok' => false, 'error' => 'sai-chu-ky']);

$request = json_decode($body, true);
if (!is_array($request) || !isset($request['ts'], $request['shows']) || !is_array($request['shows'])) {
    reply(400, ['ok' => false, 'error' => 'sai-dinh-dang']);
}
if (abs(time() - (int) $request['ts']) > MAX_CLOCK_SKEW) reply(403, ['ok' => false, 'error' => 'het-han']);

/* Chỉ giữ đúng các trường website dùng, cắt độ dài để file không phình. */
function text($value, $max) {
    $value = trim((string) $value);
    return function_exists('mb_substr') ? mb_substr($value, 0, $max, 'UTF-8') : substr($value, 0, $max);
}
function clean_row($row) {
    $out = [];
    foreach (['nen_tang' => 80, 'link_xem' => 500, 'ngon_ngu' => 40, 'long_tieng' => 5, 'free' => 5,
              'het_ban_quyen' => 5, 'gio_tap1_vn' => 25, 'lech_tap' => 6, 'link_cac_tap' => 20000] as $field => $max) {
        if (isset($row[$field]) && $row[$field] !== '') $out[$field] = text($row[$field], $max);
    }
    return $out;
}
function clean_edit($edit, $now) {
    $out = ['at' => $now * 1000];
    if (!empty($edit['hide'])) $out['hide'] = true;
    if (isset($edit['t']) && trim($edit['t']) !== '') $out['t'] = text($edit['t'], 200);
    if (isset($edit['d']) && trim($edit['d']) !== '') $out['d'] = text($edit['d'], 4000);
    if (isset($edit['rows']) && is_array($edit['rows'])) {
        $out['rows'] = array_values(array_map('clean_row', array_slice(array_filter($edit['rows'], 'is_array'), 0, 20)));
    }
    return $out;
}

if (!is_dir(DATA_DIR) && !mkdir(DATA_DIR, 0755, true)) reply(500, ['ok' => false, 'error' => 'khong-tao-duoc-thu-muc']);

$lock = fopen(DATA_DIR . '/.lock', 'c');
if (!$lock || !flock($lock, LOCK_EX)) reply(500, ['ok' => false, 'error' => 'khoa-file']);

$now = time();
$current = is_file(DATA_FILE) ? json_decode(file_get_contents(DATA_FILE), true) : null;
$shows = is_array($current['shows'] ?? null) ? $current['shows'] : [];
$shows = array_filter($shows, function ($edit) use ($now) {
    return is_array($edit) && isset($edit['at']) && $edit['at'] / 1000 > $now - KEEP_SECONDS;
});
foreach ($request['shows'] as $id => $edit) {
    if (!preg_match('/^\d{1,9}$/', (string) $id) || !is_array($edit)) continue;
    $shows[(string) $id] = clean_edit($edit, $now);
}
if (count($shows) > MAX_SHOWS) {
    uasort($shows, function ($a, $b) { return $b['at'] <=> $a['at']; });
    $shows = array_slice($shows, 0, MAX_SHOWS, true);
}

$json = json_encode(['shows' => (object) $shows], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
$temp = DATA_FILE . '.tmp';
$saved = file_put_contents($temp, $json) !== false && rename($temp, DATA_FILE);
flock($lock, LOCK_UN);
fclose($lock);
if (!$saved) reply(500, ['ok' => false, 'error' => 'khong-ghi-duoc']);

reply(200, ['ok' => true, 'count' => count($shows)]);

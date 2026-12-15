<?php
/* Link phim mang tên cũ: chuyển 301 sang đường dẫn hiện tại.
   .htaccess chỉ gọi file này khi /phim/<id>-<tên> không còn file HTML.
   Tên hiện tại lấy từ trang /phim/<id>.html mà scripts/build.mjs tạo cho từng phim, nên không cần danh sách tên cũ. */

const SITE = 'https://a4vf.net';
/* Trình duyệt chỉ nhớ một giờ. Nhớ lâu hơn thì khi phim đổi lại tên trước đó sẽ bị chuyển vòng tròn. */
const CACHE_SECONDS = 3600;

function notFound() {
    http_response_code(404);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    readfile(__DIR__ . '/404.html');
    exit;
}

$parts = explode('?', $_SERVER['REQUEST_URI'] ?? '', 2);
if (!preg_match('~^/phim/(\d{1,9})(?:-[^/]*)?/?$~', $parts[0], $match)) notFound();

$id = $match[1];
$short = __DIR__ . "/phim/$id.html";
if (!is_file($short)) notFound();

$pattern = '~<link rel="canonical" href="' . preg_quote(SITE, '~') . "(/phim/$id-[a-z0-9-]+)\"~";
if (!preg_match($pattern, (string) file_get_contents($short), $match)) notFound();

$target = $match[1];
// Trang đích chưa có file mà vẫn chuyển thì .htaccess sẽ gọi lại file này mãi.
if ($target === $parts[0] || !is_file(__DIR__ . "$target.html")) notFound();

header('Cache-Control: public, max-age=' . CACHE_SECONDS);
header('Location: ' . SITE . $target . (isset($parts[1]) && $parts[1] !== '' ? "?$parts[1]" : ''), true, 301);

<?php
/* Nơi cất dữ liệu lịch dịch: thư mục nằm cạnh public_html. Host không cho thì dùng thư mục trong web,
   file có đuôi .php và dòng đầu thoát ngay, nên mở thẳng cũng không đọc được gì. */

const KHO_GUARD = "<?php http_response_code(404); exit; ?>\n";

function kho_dir($create = false) {
    foreach ([dirname(__DIR__) . '/a4vf-lich-dich', __DIR__ . '/lich-dich-kho'] as $dir) {
        if (@is_dir($dir) || ($create && @mkdir($dir, 0700))) {
            if (@is_writable($dir)) return $dir;
        }
    }
    return '';
}

function kho_doc() {
    $dir = kho_dir();
    $raw = $dir === '' ? false : @file_get_contents($dir . '/du-lieu.php');
    $data = $raw === false ? null : json_decode(substr($raw, strlen(KHO_GUARD)), true);
    return is_array($data['nguoi'] ?? null) ? $data : ['luc' => 0, 'nguoi' => []];
}

function kho_ghi($data) {
    $file = kho_dir(true) . '/du-lieu.php';
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    return $json !== false && file_put_contents($file . '.tmp', KHO_GUARD . $json) !== false && rename($file . '.tmp', $file);
}

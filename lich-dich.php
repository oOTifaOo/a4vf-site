<?php
/* Lịch dịch riêng của từng dịch giả: /lich-dich.php?k=<mã>. Mã ngẫu nhiên 32 ký tự, web chỉ giữ bản băm.
   Sai mã thì trả 404 như trang không tồn tại. Dữ liệu do lich-dich-nhan.php ghi. */

require __DIR__ . '/lich-dich-kho.php';

header('Cache-Control: no-store, private');
header('X-Robots-Tag: noindex, nofollow, noarchive');
header('Referrer-Policy: no-referrer');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');

$code = is_string($_GET['k'] ?? null) ? $_GET['k'] : '';
$store = preg_match('/^[a-f0-9]{32}$/', $code) ? kho_doc() : ['nguoi' => []];
$person = $store['nguoi'][hash('sha256', $code)] ?? null;
header('Content-Type: text/html; charset=utf-8');
if (!$person) {
    http_response_code(404);
    if (is_file(__DIR__ . '/404.html')) readfile(__DIR__ . '/404.html');
    else echo 'Không tìm thấy trang.';
    exit;
}
$json = json_encode(['luc' => $store['luc'], 'nguoi' => $person], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP);
?>
<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Lịch dịch</title>
<link rel="icon" href="/favicon.ico">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600&family=Cal+Sans&display=swap">
<style>
:root{color-scheme:light dark;--bg:#eef1f7;--card:#fff;--raise:#e4e9f3;--ink:#1d2330;--muted:#5a6579;--line:#d3dae8;--head:#2e4fa0;--accent:#1a55a3;--ok:#0b7350;--ok-bg:#d9f0e6;--warn:#8a5a00;--warn-bg:#fcecc8;--bad:#b3261e;--bad-bg:#fbe1de}
@media(prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#292a2a;--card:#323334;--raise:#45474a;--ink:#ececec;--muted:#b4b7bb;--line:#46484a;--accent:#7cc2f2;--ok:#6fe0b6;--ok-bg:#1f4a3b;--warn:#ffd27a;--warn-bg:#54431c;--bad:#ff9c94;--bad-bg:#5a2a27}}
:root[data-theme=dark]{color-scheme:dark;--bg:#292a2a;--card:#323334;--raise:#45474a;--ink:#ececec;--muted:#b4b7bb;--line:#46484a;--accent:#7cc2f2;--ok:#6fe0b6;--ok-bg:#1f4a3b;--warn:#ffd27a;--warn-bg:#54431c;--bad:#ff9c94;--bad-bg:#5a2a27}
:root[data-theme=light]{color-scheme:light}
*{box-sizing:border-box;min-width:0}
[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow-x:clip}
.in{max-width:920px;margin:auto;padding-inline:max(16px,3vw)}
header{background:var(--head);color:#fff;padding-block:22px 26px}
header p{margin:0}
.brand{font-weight:600;font-size:15px;opacity:.9}
h1,h2{font-family:"Cal Sans","Be Vietnam Pro",system-ui,sans-serif;font-weight:400;line-height:1.1;text-wrap:balance}
h1{font-size:clamp(32px,7vw,46px);margin:10px 0 8px}
.lead{font-size:17px;max-width:60ch}
h2{font-size:25px;margin:34px 0 12px}
a{color:var(--accent)}
.day{display:grid;grid-template-columns:104px minmax(0,1fr);background:var(--card);border-bottom:1px solid var(--line)}
.day:first-child{border-radius:14px 14px 0 0}.day:last-child{border-radius:0 0 14px 14px;border:0}.day:only-child{border-radius:14px}
.date{padding:14px 8px 14px 16px;line-height:1.25;font-size:14px;color:var(--muted)}
.date b{display:block;font:400 30px/1.1 "Cal Sans","Be Vietnam Pro",sans-serif;color:var(--ink)}
.late .date b,.late .date span{color:var(--bad)}
.date span{display:block;font-weight:600;color:var(--accent)}
.day ul,.log,.eps{list-style:none;margin:0;padding:0}
.day li{padding:13px 16px 13px 8px;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;justify-content:space-between}
.day li+li{border-top:1px solid var(--line)}
.day li>div{flex:1 1 260px}
.t{font-weight:600;overflow-wrap:anywhere}
.ep{color:var(--muted)}
.chip{display:inline-block;padding:2px 10px;border-radius:99px;font-size:14px;font-weight:600;white-space:nowrap;background:var(--raise);color:var(--muted)}
.co{background:var(--ok-bg);color:var(--ok)}.tam{background:var(--warn-bg);color:var(--warn)}
.show{background:var(--card);border-radius:14px;padding:16px;margin-bottom:10px}
.show h3{margin:0;font-size:17px;line-height:1.35}
.show p{margin:3px 0 0}
.row{display:flex;flex-wrap:wrap;gap:0 18px;align-items:center;margin-top:4px}
.row a,summary{min-height:44px;display:inline-flex;align-items:center;font-weight:600}
summary{cursor:pointer;color:var(--accent)}
summary::before{content:"+";width:1.1em}details[open]>summary::before{content:"–"}
details{flex:1 1 100%;order:3}
.eps li{display:grid;grid-template-columns:64px minmax(0,1fr) auto;gap:10px;padding:8px 0;border-top:1px solid var(--line);align-items:center}
.log li{background:var(--card);padding:11px 16px;border-bottom:1px solid var(--line)}
.log li:first-child{border-radius:14px 14px 0 0}.log li:last-child{border-radius:0 0 14px 14px;border:0}.log li:only-child{border-radius:14px}
.old{background:var(--warn-bg);color:var(--warn);border-radius:14px;padding:12px 16px;margin:20px 0 0;font-weight:600}
.none{background:var(--card);border-radius:14px;padding:16px;margin:0}
footer{color:var(--muted);font-size:14px;padding-block:22px 40px}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px;border-radius:4px}
@media(max-width:520px){.day{grid-template-columns:82px minmax(0,1fr)}.date{padding-left:12px}.date b{font-size:26px}.day li{padding-right:12px}.day li>div{flex-basis:100%}.eps li{grid-template-columns:56px minmax(0,1fr)}.eps .chip{grid-column:2;justify-self:start}}
</style>
</head>
<body>
<div id="app"><p class="in">Đang mở lịch…</p></div>
<script type="application/json" id="data"><?= $json ?></script>
<script>{
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const THU = ["Chủ Nhật", "thứ Hai", "thứ Ba", "thứ Tư", "thứ Năm", "thứ Sáu", "thứ Bảy"];
const DAY = 864e5;
const at = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const thu = (iso) => THU[new Date(at(iso)).getUTCDay()];
const ngay = (iso) => { const d = new Date(at(iso)); return `${d.getUTCDate()} tháng ${d.getUTCMonth() + 1}`; };
const hoa = (s) => s[0].toUpperCase() + s.slice(1);
const MAT = { co: "Có material", tam: "Material tạm", chua: "Chưa có material", "?": "Material: hỏi A4V" };
const chip = (e) => e.nop ? '<span class="chip">Đã nộp</span>' : `<span class="chip ${e.mat === "?" ? "" : e.mat}">${MAT[e.mat]}</span>`;
const link = (b) => b.syn ? `<a href="${esc(b.syn)}" target="_blank" rel="noopener noreferrer" aria-label="Synopsis ${esc(b.ten)}">Synopsis</a>` : "";

/* "Từ 25 tháng 12, thứ Sáu hàng tuần." Mấy tập đầu lệch nhịp thì ghi riêng từng ngày. */
function nhip(tap) {
  let i = tap.length - 1;
  while (i > 0 && at(tap[i].han) - at(tap[i - 1].han) === 7 * DAY) i--;
  if (tap.length - i < 2) i = tap.length;
  const days = new Map();
  const dau = tap.slice(0, i).filter((e) => !e.nop || i === tap.length);
  for (const e of dau) days.set(e.han, [...(days.get(e.han) || []), e.so]);
  const parts = [...days].map(([d, eps]) => `Tập ${eps.join(" và ")} ngày ${ngay(d)} (${thu(d)}).`);
  if (i < tap.length) parts.push(`${i ? `Tập ${tap[i].so} từ` : "Từ"} ${ngay(tap[i].han)}, ${thu(tap[i].han)} hàng tuần.`);
  return parts.join(" ");
}
function doi(c) {
  const ten = `<b>${esc(c.bo)}</b>`;
  if (c.loai === "bo") return `${ten}: bộ mới giao.`;
  if (c.loai === "han") return `${ten} tập ${esc(c.so)}: hạn đổi từ ${ngay(c.cu)} sang ${ngay(c.moi)}.`;
  return `${ten} tập ${esc(c.so)}: ${c.loai === "co" ? "đã có material" : "có material tạm, chờ bản final"}.`;
}
function ve(root, data) {
  const vn = (ms, o) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", ...o }).format(ms);
  const nay = vn(Date.now(), {});
  const cach = (iso) => Math.round((at(iso) - at(nay)) / DAY);
  const p = data.nguoi;
  const co = p.bo.filter((b) => b.tap.length), chua = p.bo.filter((b) => !b.tap.length);
  const cho = co.flatMap((b) => b.tap.filter((e) => !e.nop).map((e) => ({ ...e, b }))).sort((x, y) => at(x.han) - at(y.han));
  const tre = cho.filter((e) => cach(e.han) < 0), tuan = cho.filter((e) => cach(e.han) >= 0 && cach(e.han) <= 7);
  const hien = cho.filter((e) => cach(e.han) <= 14);
  const nhom = new Map();
  for (const e of hien) nhom.set(e.han, [...(nhom.get(e.han) || []), e]);
  const khi = (n) => n < -1 ? `Quá hạn ${-n} ngày` : n === -1 ? "Quá hạn 1 ngày" : n === 0 ? "Hôm nay" : n === 1 ? "Ngày mai" : `Còn ${n} ngày`;
  const lead = [tre.length ? `${tre.length} tập đã quá hạn.` : "", tuan.length ? `${tuan.length} tập cần nộp trong 7 ngày tới.` : "Không có tập nào đến hạn trong 7 ngày tới."].join(" ");
  const cu = Date.now() - data.luc * 1000 > 3 * 36e5;
  const luc = `${vn(data.luc * 1000, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} ngày ${ngay(vn(data.luc * 1000, {}))}`;
  const theoHan = [...co].sort((x, y) => at((x.tap.find((e) => !e.nop) || x.tap[0]).han) - at((y.tap.find((e) => !e.nop) || y.tap[0]).han));
  root.innerHTML = `<header><div class="in"><p class="brand">A4VFamily</p><h1>Lịch dịch của ${esc(p.ten)}</h1><p class="lead">${lead}</p></div></header>
<main class="in">${cu ? `<p class="old">Lịch chưa cập nhật từ ${luc}. Hãy hỏi lại A4V trước khi dựa vào ngày ở đây.</p>` : ""}
${p.doi && p.doi.length ? `<h2>Vừa thay đổi</h2><ul class="log">${p.doi.map((c) => `<li>${doi(c)}</li>`).join("")}</ul>` : ""}
<h2>Cần nộp trong hai tuần</h2>${nhom.size ? `<div>${[...nhom].map(([d, es]) => `<section class="day${cach(d) < 0 ? " late" : ""}"><div class="date"><b>${new Date(at(d)).getUTCDate()}/${new Date(at(d)).getUTCMonth() + 1}</b>${hoa(thu(d))}<span>${khi(cach(d))}</span></div><ul>${es.map((e) => `<li><div><span class="t">${esc(e.b.ten)}</span> <span class="ep">tập ${esc(e.so)}</span></div>${chip(e)}${link(e.b)}</li>`).join("")}</ul></section>`).join("")}</div>` : '<p class="none">Không có tập nào.</p>'}
<h2>${co.length} bộ đang dịch</h2>${theoHan.map((b) => { const con = b.tap.filter((e) => !e.nop).length; return `<article class="show"><h3>${esc(b.ten)}</h3><p>${nhip(b.tap)}</p><div class="row">${link(b)}<details><summary>Xem ${b.tap.length} tập, còn ${con} tập chưa nộp</summary><ul class="eps">${b.tap.map((e) => `<li><b>Tập ${esc(e.so)}</b><span>${hoa(thu(e.han))}, ${ngay(e.han)}</span>${chip(e)}</li>`).join("")}</ul></details></div></article>`; }).join("")}
${chua.length ? `<h2>Đã giao, chưa có deadline</h2>${chua.map((b) => `<article class="show"><h3>${esc(b.ten)}</h3>${b.syn ? `<div class="row">${link(b)}</div>` : ""}</article>`).join("")}` : ""}</main>
<footer class="in">Cập nhật lúc ${luc}. Link này chỉ dành cho ${esc(p.ten)}, xin đừng chuyển tiếp: ai có link đều xem được.</footer>`;
}
ve(document.getElementById("app"), JSON.parse(document.getElementById("data").textContent));
}</script>
</body>
</html>

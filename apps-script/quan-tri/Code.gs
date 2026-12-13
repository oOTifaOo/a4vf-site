// App quản trị A4VF: sửa tên, mô tả, nền tảng, lịch chiếu của từng phim ngay trên giao diện web.
//
// Cài đặt (một lần):
// 1. Tạo một dự án Apps Script RIÊNG (script.google.com > Dự án mới). Không dán vào dự án của Datasheet hay Hòm thư.
// 2. Dán file này vào Code.gs, tạo thêm file HTML tên "Index" rồi dán apps-script/quan-tri/Index.html.
// 3. Deploy > New deployment > Web app: Execute as "Me", Who has access "Only myself".
//    Chỉ chủ tài khoản mở được app; Google lo phần đăng nhập.
// 4. Mở app, vào Cài đặt: dán GitHub token (để tự cập nhật web) và tạo khoá sửa nhanh (để web đổi sau vài giây).
//
// Khi bấm Lưu:
// - Ghi vào Sheet1 đúng các cột đang dùng (các cột khác giữ nguyên).
// - Gửi bản sửa nhanh tới a4vf.net/sua-nhanh.php (ký bằng khoá bí mật) để web hiện ngay.
// - Hẹn chạy workflow "Cập nhật lịch chiếu" sau 3 phút (gộp nhiều lần lưu liền nhau thành một lần).
// Token và khoá nằm trong Script Properties của dự án, không nằm trong code hay repo.

const QT_SHEET_ID = "14Vzk3IeLlagP2YEm7LaGZRnoYcl5kHGPj4VzF5weT30";
const QT_TAB = "Sheet1";
const QT_SITE = "https://a4vf.net";
const QT_REPO = "oOTifaOo/a4vf-site";
const QT_WORKFLOW = "update.yml";
const QT_DELAY_MS = 3 * 60 * 1000;
const QT_ROW_FIELDS = ["nen_tang", "link_xem", "ngon_ngu", "gio_tap1_vn", "long_tieng", "free", "het_ban_quyen", "lech_tap", "link_cac_tap"];
const QT_REQUIRED = ["anilist_id", "ten_viet", "mo_ta", "an"].concat(QT_ROW_FIELDS);
const QT_MARK = "x";

function doGet() {
  return HtmlService.createHtmlOutputFromFile("Index")
    .setTitle("A4VF Quản trị")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

// ---------- Sheet ----------

function qtSheet_() {
  const sheet = SpreadsheetApp.openById(QT_SHEET_ID).getSheetByName(QT_TAB);
  if (!sheet) throw new Error("Không tìm thấy tab " + QT_TAB);
  return sheet;
}

function qtColumns_(sheet) {
  const head = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0].map(function (h) { return String(h).trim().toLowerCase(); });
  const col = {};
  head.forEach(function (name, index) { if (name && !(name in col)) col[name] = index; });
  const missing = QT_REQUIRED.filter(function (name) { return !(name in col); });
  if (missing.length) throw new Error("Sheet1 thiếu cột: " + missing.join(", "));
  return { col: col, width: head.length };
}

function qtValues_(sheet, width) {
  const last = sheet.getLastRow();
  return last < 2 ? [] : sheet.getRange(2, 1, last - 1, width).getDisplayValues();
}

const qtYes_ = function (value) { return /^(x|1|y|yes|true|co|có|v|✓|✔)$/i.test(String(value || "").trim()); };

function qtCleanId_(id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0 || n > 999999999) throw new Error("Mã AniList không hợp lệ");
  return n;
}

/** Danh sách mã AniList đang có trong Sheet, để lọc phim "Chưa có Sheet". */
function layIdTrongSheet() {
  const sheet = qtSheet_();
  const info = qtColumns_(sheet);
  const ids = {};
  qtValues_(sheet, info.width).forEach(function (row) {
    const id = Number(row[info.col.anilist_id]);
    if (Number.isInteger(id) && id > 0) ids[id] = true;
  });
  return Object.keys(ids).map(Number);
}

/** Các dòng của một phim trong Sheet. */
function layPhim(id) {
  id = qtCleanId_(id);
  const sheet = qtSheet_();
  const info = qtColumns_(sheet);
  const rows = [];
  qtValues_(sheet, info.width).forEach(function (values, index) {
    if (Number(values[info.col.anilist_id]) !== id) return;
    const row = { row: index + 2 };
    QT_ROW_FIELDS.concat(["ten_viet", "mo_ta", "an"]).forEach(function (field) { row[field] = values[info.col[field]]; });
    rows.push(row);
  });
  const first = function (field) { const hit = rows.filter(function (r) { return String(r[field]).trim(); })[0]; return hit ? hit[field] : ""; };
  return {
    id: id,
    rows: rows.map(function (r) { const out = { row: r.row }; QT_ROW_FIELDS.forEach(function (f) { out[f] = r[f]; }); return out; }),
    ten_viet: first("ten_viet"),
    mo_ta: first("mo_ta"),
    an: rows.length > 0 && rows.every(function (r) { return String(r.an).trim(); }),
  };
}

/** Mô tả đang hiện trên web (để gợi ý khi ô mo_ta trong Sheet còn trống). */
function layMoTaWeb(season, id) {
  if (!/^(winter|spring|summer|fall)-\d{4}$/.test(String(season))) return "";
  const res = UrlFetchApp.fetch(QT_SITE + "/du-lieu/mo-ta-" + season + ".json", { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return "";
  try { return JSON.parse(res.getContentText())[qtCleanId_(id)] || ""; } catch (err) { return ""; }
}

function qtText_(value, max) { return String(value == null ? "" : value).replace(/\r\n/g, "\n").trim().slice(0, max); }
// Sheet tự hiểu chuỗi bắt đầu bằng = + - @ là công thức: thêm dấu ' để giữ nguyên chữ.
function qtSafe_(value) { return /^[=+\-@]/.test(value) ? "'" + value : value; }

function qtCleanRow_(row) {
  const out = {};
  QT_ROW_FIELDS.forEach(function (field) {
    let value = qtText_(row[field], field === "link_cac_tap" ? 20000 : 500);
    if (["long_tieng", "free", "het_ban_quyen"].indexOf(field) >= 0) value = qtYes_(value) || row[field] === true ? QT_MARK : "";
    if (field === "lech_tap" && value && !/^-?\d{1,4}$/.test(value)) throw new Error("Lệch tập phải là số: " + value);
    if (field === "gio_tap1_vn" && value && !/^(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4})[ T]\d{1,2}:\d{2}(:\d{2})?$/.test(value)) {
      throw new Error("Giờ tập 1 cần dạng 2027-01-12 22:00, đang là: " + value);
    }
    // Sheet tự hiểu chuỗi bắt đầu bằng = + - @ là công thức.
    if (/^[=+@]/.test(value) || (/^-/.test(value) && field !== "lech_tap")) value = "'" + value;
    out[field] = value;
  });
  if (!out.nen_tang) throw new Error("Mỗi dòng nền tảng cần có tên nền tảng");
  return out;
}

/** Lưu một phim. data: { ten_viet, mo_ta, an, rows: [{ row?, nen_tang, ... }] } */
function luuPhim(id, data) {
  id = qtCleanId_(id);
  data = data || {};
  const rows = (data.rows || []).slice(0, 20).map(function (row) {
    const clean = qtCleanRow_(row);
    clean.row = row.row ? Number(row.row) : 0;
    return clean;
  });
  if (!rows.length) throw new Error("Cần ít nhất một dòng nền tảng");
  const tenViet = qtText_(data.ten_viet, 200);
  const moTa = qtText_(data.mo_ta, 4000);
  const hide = Boolean(data.an);

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = qtSheet_();
    const info = qtColumns_(sheet);
    const values = qtValues_(sheet, info.width);
    const owned = {};
    values.forEach(function (row, index) { if (Number(row[info.col.anilist_id]) === id) owned[index + 2] = row; });

    rows.forEach(function (row) {
      if (row.row && !owned[row.row]) throw new Error("Dòng " + row.row + " trong Sheet đã đổi. Hãy mở lại phim rồi sửa lại.");
    });

    const setCell = function (rowNumber, field, value) {
      const current = owned[rowNumber] ? owned[rowNumber][info.col[field]] : "";
      if (String(current) !== String(value).replace(/^'/, "")) sheet.getRange(rowNumber, info.col[field] + 1).setValue(value);
    };

    rows.forEach(function (row) {
      if (row.row) {
        QT_ROW_FIELDS.forEach(function (field) { setCell(row.row, field, row[field]); });
      } else {
        const line = new Array(info.width).fill("");
        line[info.col.anilist_id] = id;
        QT_ROW_FIELDS.forEach(function (field) { line[info.col[field]] = row[field]; });
        sheet.appendRow(line);
        row.row = sheet.getLastRow();
        owned[row.row] = line.map(String);
      }
    });

    // Tên và mô tả: website lấy từ dòng đầu tiên có điền, nên ghi vào dòng đầu tiên của phim.
    const firstRow = Math.min.apply(null, Object.keys(owned).map(Number));
    setCell(firstRow, "ten_viet", qtSafe_(tenViet));
    setCell(firstRow, "mo_ta", qtSafe_(moTa));
    // Ẩn phim: website bỏ qua từng dòng có cột an, nên đánh dấu tất cả các dòng của phim.
    Object.keys(owned).forEach(function (rowNumber) { setCell(Number(rowNumber), "an", hide ? QT_MARK : ""); });
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  const quick = qtGuiSuaNhanh_(id, {
    t: tenViet, d: moTa, hide: hide,
    rows: rows.map(function (row) { const out = {}; QT_ROW_FIELDS.forEach(function (f) { out[f] = String(row[f]).replace(/^'/, ""); }); return out; }),
  });
  return { quick: quick, capNhat: qtHenCapNhat_() };
}

// ---------- Sửa nhanh (a4vf.net/sua-nhanh.php) ----------

function qtHex_(bytes) {
  return bytes.map(function (b) { return ("0" + (b & 0xff).toString(16)).slice(-2); }).join("");
}

function qtGuiSuaNhanh_(id, edit) {
  const key = PropertiesService.getScriptProperties().getProperty("QUAN_TRI_KEY");
  if (!key) return "chua-cai-dat";
  const shows = {};
  if (id) shows[id] = edit;
  const body = JSON.stringify({ ts: Math.floor(Date.now() / 1000), shows: shows });
  const signature = qtHex_(Utilities.computeHmacSha256Signature(body, key, Utilities.Charset.UTF_8));
  try {
    const res = UrlFetchApp.fetch(QT_SITE + "/sua-nhanh.php", {
      method: "post",
      contentType: "application/json; charset=utf-8",
      payload: Utilities.newBlob(body, "application/json").getBytes(),
      headers: { "X-Signature": signature },
      muteHttpExceptions: true,
    });
    const text = res.getContentText();
    if (res.getResponseCode() === 200) return "ok";
    let error = "";
    try { error = JSON.parse(text).error || ""; } catch (err) { error = "HTTP " + res.getResponseCode(); }
    return "loi:" + error;
  } catch (err) {
    return "loi:" + err.message;
  }
}

/** Gửi một yêu cầu rỗng để kiểm tra khoá đã khớp với host chưa. */
function kiemTraSuaNhanh() {
  return qtGuiSuaNhanh_(0, null);
}

// ---------- Cập nhật web qua GitHub Actions ----------

function qtHenCapNhat_() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty("GITHUB_TOKEN")) return "chua-cai-dat";
  const pending = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === "guiCapNhatGithub"; });
  if (!pending) ScriptApp.newTrigger("guiCapNhatGithub").timeBased().after(QT_DELAY_MS).create();
  return "da-hen";
}

function qtGithub_(method, path, payload) {
  const token = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN");
  if (!token) throw new Error("Chưa có GitHub token");
  const options = {
    method: method,
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    muteHttpExceptions: true,
  };
  if (payload) { options.contentType = "application/json"; options.payload = JSON.stringify(payload); }
  return UrlFetchApp.fetch("https://api.github.com" + path, options);
}

/** Chạy bởi trigger hẹn giờ (hoặc bấm tay trong Cài đặt). */
function guiCapNhatGithub() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "guiCapNhatGithub") ScriptApp.deleteTrigger(t); });
  const res = qtGithub_("post", "/repos/" + QT_REPO + "/actions/workflows/" + QT_WORKFLOW + "/dispatches", { ref: "main" });
  const ok = res.getResponseCode() === 204;
  PropertiesService.getScriptProperties().setProperty("LAST_DISPATCH", JSON.stringify({ at: Date.now(), ok: ok, code: res.getResponseCode() }));
  if (!ok) throw new Error("GitHub từ chối (" + res.getResponseCode() + "): " + res.getContentText().slice(0, 200));
  return true;
}

// ---------- Cài đặt ----------

function layCaiDat() {
  const props = PropertiesService.getScriptProperties();
  let last = null;
  try { last = JSON.parse(props.getProperty("LAST_DISPATCH") || "null"); } catch (err) { last = null; }
  return {
    github: Boolean(props.getProperty("GITHUB_TOKEN")),
    khoa: Boolean(props.getProperty("QUAN_TRI_KEY")),
    henCapNhat: ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === "guiCapNhatGithub"; }),
    lanCapNhat: last,
  };
}

/** Lưu GitHub token sau khi thử quyền chạy workflow. Token chỉ nằm trong Script Properties. */
function luuGithubToken(token) {
  token = String(token || "").trim();
  if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(token)) throw new Error("Token không đúng định dạng (bắt đầu bằng github_pat_ hoặc ghp_)");
  const props = PropertiesService.getScriptProperties();
  const old = props.getProperty("GITHUB_TOKEN");
  props.setProperty("GITHUB_TOKEN", token);
  const res = qtGithub_("get", "/repos/" + QT_REPO + "/actions/workflows/" + QT_WORKFLOW);
  if (res.getResponseCode() !== 200) {
    if (old) props.setProperty("GITHUB_TOKEN", old); else props.deleteProperty("GITHUB_TOKEN");
    throw new Error("Token chưa đọc được workflow (" + res.getResponseCode() + "). Kiểm tra quyền Actions: Read and write cho repo a4vf-site.");
  }
  return true;
}

/** Tạo khoá sửa nhanh mới. Trả về khoá đúng một lần để dán vào secret QUAN_TRI_KEY trên GitHub. */
function taoKhoaSuaNhanh() {
  const key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "");
  PropertiesService.getScriptProperties().setProperty("QUAN_TRI_KEY", key);
  return key;
}

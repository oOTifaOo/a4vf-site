/* Lớp "sửa nhanh": app quản trị (apps-script/quan-tri) ghi chỉnh sửa vào /sua-nhanh/sua-nhanh.json trên host
   qua sua-nhanh.php. Website áp các chỉnh sửa này lên data.js ngay khi tải, nên thay đổi hiện sau vài giây.
   Lần cập nhật dữ liệu kế tiếp đã có chỉnh sửa trong Sheet, khi đó bản sửa nhanh cũ tự hết hiệu lực.
   File này chỉ làm việc với dữ liệu thô của data.js (tên trường ngắn), không đụng tới DOM. */

const EDITS_URL = '/sua-nhanh/sua-nhanh.json';
const FETCH_TIMEOUT_MS = 1500;
// Bản CSV của Sheet có thể chậm vài phút, nên giữ bản sửa nhanh thêm một lúc sau lần cập nhật dữ liệu.
const GRACE_MS = 30 * 60 * 1000;
const YES = /^(x|1|y|yes|true|co|có|v|✓|✔)$/i;
// Giống platformRank trong scripts/update.mjs: kênh YouTube miễn phí luôn là nền tảng chính.
const platformRank = ({ nen_tang: name = '' }) => (/muse/i.test(name) ? 0 : /ani-?one/i.test(name) ? 1 : /^pops$/i.test(name) ? 2 : 3);

export async function loadQuickEdits() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(`${EDITS_URL}?t=${Math.floor(Date.now() / 10_000)}`, { cache: 'no-store', signal: controller.signal });
    if (!response.ok) return {};
    const data = await response.json();
    return data && typeof data === 'object' ? data.shows ?? {} : {};
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}

/** Giờ Việt Nam "2027-01-12 22:00" hoặc "12/01/2027 22:00" → ISO UTC, giống scripts/update.mjs. */
function vnToIso(value) {
  const text = String(value ?? '').trim();
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})/.exec(text);
  let parts = match && [match[1], match[2], match[3], match[4], match[5]];
  if (!parts) {
    match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})[ T](\d{1,2}):(\d{2})/.exec(text);
    parts = match && [match[3], match[2], match[1], match[4], match[5]];
  }
  if (!parts) return '';
  const [y, mo, d, h, mi] = parts.map(Number);
  const ms = Date.UTC(y, mo - 1, d, h - 7, mi);
  return Number.isNaN(ms) ? '' : new Date(ms).toISOString().replace('.000Z', 'Z');
}

const cleanUrl = (value) => {
  let url = String(value ?? '').trim();
  if (!url) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = `https://${url}`;
  return /^https?:\/\//i.test(url) ? url : '';
};

function episodeLinks(text) {
  const links = {};
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const match = /^\s*(\d{1,4})\s*[|=]\s*(\S+)\s*$/.exec(line);
    const url = match && cleanUrl(match[2]);
    if (url) links[Number(match[1])] = url;
  }
  return links;
}

/** Dòng nền tảng của app quản trị → mục ps của data.js. Thiếu gì thì giữ của bản cũ cùng tên nền tảng. */
function toPlatform(row, old, fallbackFirst) {
  const links = episodeLinks(row.link_cac_tap);
  const offset = Number(row.lech_tap) || 0;
  return {
    n: row.nen_tang || old?.n || 'Chưa rõ',
    u: cleanUrl(row.link_xem) || old?.u || '#',
    lang: row.ngon_ngu || 'Vietsub',
    ...(YES.test(String(row.long_tieng ?? '').trim()) ? { dub: true } : {}),
    ...(YES.test(String(row.free ?? '').trim()) ? { free: 1 } : {}),
    first: vnToIso(row.gio_tap1_vn) || old?.first || fallbackFirst,
    ...(Object.keys(links).length ? { e: links } : old?.e ? { e: old.e } : {}),
    ...(offset ? { o: offset } : old?.o ? { o: old.o } : {}),
    ...(old?.m ? { m: old.m } : {}),
    ...(old?.cr ? { cr: old.cr } : {}),
  };
}

function editedShow(raw, edit) {
  const show = { ...raw };
  if (edit.t) show.t = edit.t;
  if (edit.d) {
    // data.js trên host tách mô tả ra file riêng (md: 1); có mô tả mới thì dùng luôn, khỏi tải file đó.
    show.d = edit.d;
    delete show.md;
  }
  const rows = Array.isArray(edit.rows) ? edit.rows : [];
  if (!rows.length) return show;
  const active = rows.filter((row) => !YES.test(String(row.het_ban_quyen ?? '').trim()))
    .sort((a, b) => platformRank(a) - platformRank(b));
  if (!active.length) return { ...show, gone: 1 };
  const old = raw.ps ?? [];
  const ps = active.map((row) => toPlatform(row, old.find((platform) => platform.n === row.nen_tang), raw.first));
  // Nền tảng Engsub do AniList tự thêm không nằm trong Sheet: giữ lại.
  const names = new Set(ps.map((platform) => platform.n));
  for (const platform of old) if (platform.lang === 'Engsub' && !names.has(platform.n)) ps.push(platform);
  const { gone, ...rest } = show;
  return { ...rest, ps, first: ps[0].first };
}

/** Áp chỉnh sửa lên danh sách phim thô. dataTime: lúc tạo data.js (ms), 0 nếu chưa rõ. */
export function applyQuickEdits(shows, edits, dataTime = 0) {
  const entries = Object.entries(edits ?? {}).filter(([, edit]) => edit && Number(edit.at) > dataTime - GRACE_MS);
  if (!entries.length) return shows;
  const byId = new Map(entries.map(([id, edit]) => [Number(id), edit]));
  return shows.flatMap((raw) => {
    const edit = byId.get(raw.id);
    if (!edit) return [raw];
    if (edit.hide) return [];
    return [editedShow(raw, edit)];
  });
}

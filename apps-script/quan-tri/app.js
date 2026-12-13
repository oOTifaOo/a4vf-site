/* Script của app quản trị (apps-script/quan-tri/Index.html nạp file này qua jsDelivr).
   Tách khỏi Index.html vì Apps Script xử lý lại script viết thẳng trong trang và làm hỏng chuỗi. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const FIELDS = ['nen_tang', 'link_xem', 'ngon_ngu', 'gio_tap1_vn', 'long_tieng', 'free', 'het_ban_quyen', 'lech_tap', 'link_cac_tap'];
  const SEASON_VI = { winter: 'Đông', spring: 'Xuân', summer: 'Hạ', fall: 'Thu' };
  const YES = /^(x|1|y|yes|true|co|có|v|✓|✔)$/i;
  const run = (name, ...args) => new Promise((resolve, reject) => {
    google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)[name](...args);
  });

  /* global SHOWS */
  const shows = (typeof SHOWS !== 'undefined' ? SHOWS : []).slice().sort((a, b) => (b.v || 0) - (a.v || 0));
  const byId = new Map(shows.map((s) => [s.id, s]));
  let sheetIds = new Set();
  let filter = 'all';
  let current = null;   // { id, raw, sheet }
  let dirty = false;

  $('data-note').textContent = shows.length ? `${shows.length} phim từ data.js` : 'Không tải được data.js';
  const platformNames = [...new Set(shows.flatMap((s) => (s.ps || []).map((p) => p.n)))].sort();
  $('platforms').innerHTML = platformNames.map((n) => `<option value="${esc(n)}">`).join('');

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const seasonName = (key) => { const [f, y] = String(key || '').split('-'); return SEASON_VI[f] ? `${SEASON_VI[f]} ${y}` : ''; };
  const norm = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  const toVn = (iso) => {
    if (!iso) return '';
    const d = new Date(Date.parse(iso) + 7 * 3600e3);
    const q = (n) => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}-${q(d.getUTCMonth() + 1)}-${q(d.getUTCDate())} ${q(d.getUTCHours())}:${q(d.getUTCMinutes())}`;
  };
  const vnMs = (text) => {
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})/.exec(String(text || '').trim());
    if (m) return Date.UTC(+m[1], m[2] - 1, +m[3], m[4] - 7, +m[5]);
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})[ T](\d{1,2}):(\d{2})/.exec(String(text || '').trim());
    return m ? Date.UTC(+m[3], m[2] - 1, +m[1], m[4] - 7, +m[5]) : NaN;
  };

  // ---------- Danh sách ----------
  function renderList() {
    const q = norm($('q').value.trim());
    const list = shows.filter((s) => {
      if (filter === 'nosheet' && sheetIds.has(s.id)) return false;
      if (filter === 'sheet' && !sheetIds.has(s.id)) return false;
      if (!q) return true;
      return String(s.id) === q || norm([s.t, s.alt, s.en].join(' ')).includes(q);
    });
    $('count').textContent = `${list.length} phim${list.length > 200 ? ' (hiện 200 phim đầu)' : ''}`;
    $('list').innerHTML = list.slice(0, 200).map((s) => `
      <button class="item" role="listitem" data-id="${s.id}" aria-current="${current && current.id === s.id}">
        <img src="${esc(s.img || '')}" alt="" loading="lazy">
        <span><span class="t">${esc(s.t)}</span><span class="s">${s.id} · ${esc(seasonName(s.s))}${sheetIds.has(s.id) ? '' : ' · chưa có Sheet'}</span></span>
      </button>`).join('');
  }
  $('q').addEventListener('input', renderList);
  $('q').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && /^\d{1,9}$/.test($('q').value.trim())) openShow(Number($('q').value.trim()));
  });
  document.querySelectorAll('[data-filter]').forEach((chip) => chip.addEventListener('click', () => {
    filter = chip.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    renderList();
  }));
  $('list').addEventListener('click', (e) => {
    const item = e.target.closest('[data-id]');
    if (item) openShow(Number(item.dataset.id));
  });

  // ---------- Form ----------
  function rowHtml(row, index) {
    const v = (f) => esc(row[f] || '');
    const checked = (f) => (YES.test(String(row[f] || '').trim()) ? 'checked' : '');
    return `
      <div class="row${row.row ? '' : ' new'}" data-index="${index}" data-row="${row.row || ''}">
        <label class="f">Nền tảng<input type="text" data-f="nen_tang" list="platforms" value="${v('nen_tang')}" required></label>
        <label class="f">Giờ tập 1 (giờ VN)<input type="text" data-f="gio_tap1_vn" value="${v('gio_tap1_vn')}" placeholder="2027-01-12 22:00"></label>
        <label class="f">Ngôn ngữ<input type="text" data-f="ngon_ngu" list="languages" value="${v('ngon_ngu')}" placeholder="Vietsub"></label>
        <div class="toggles">
          <label><input type="checkbox" data-f="free" ${checked('free')}>Free</label>
          <label><input type="checkbox" data-f="long_tieng" ${checked('long_tieng')}>Lồng tiếng</label>
          <label><input type="checkbox" data-f="het_ban_quyen" ${checked('het_ban_quyen')}>Hết BQ</label>
          ${row.row ? '' : '<button type="button" class="btn small" data-remove>Bỏ</button>'}
        </div>
        <details${row.link_cac_tap || row.lech_tap ? ' open' : ''}>
          <summary>Link xem, lệch tập, link từng tập${row.row ? ` · dòng ${row.row} trong Sheet` : ' · dòng mới, tạo khi lưu'}</summary>
          <div class="more">
            <label class="f">Link xem<input type="text" data-f="link_xem" value="${v('link_xem')}" placeholder="https://"></label>
            <label class="f">Lệch tập<input type="text" data-f="lech_tap" value="${v('lech_tap')}" placeholder="0"></label>
            <label class="f wide">Link từng tập (mỗi dòng: số tập|link)<textarea data-f="link_cac_tap" rows="3" placeholder="1|https://...">${v('link_cac_tap')}</textarea></label>
          </div>
        </details>
      </div>`;
  }

  function readRows() {
    return [...$('rows').querySelectorAll('.row')].map((el) => {
      const row = { row: Number(el.dataset.row) || 0 };
      FIELDS.forEach((f) => {
        const input = el.querySelector(`[data-f="${f}"]`);
        row[f] = input.type === 'checkbox' ? (input.checked ? 'x' : '') : input.value.trim();
      });
      return row;
    });
  }

  async function openShow(id) {
    if (dirty && !window.confirm('Phim đang sửa chưa lưu. Bỏ các thay đổi?')) return;
    const raw = byId.get(id) || null;
    setStatus('Đang tải dữ liệu từ Sheet…');
    $('empty').hidden = true;
    let sheet;
    try {
      sheet = await run('layPhim', id);
    } catch (err) {
      setStatus(err.message, 'bad');
      return;
    }
    current = { id, raw, sheet };
    dirty = false;
    // Phim chưa có trong Sheet: điền sẵn nền tảng thật từ data.js (lấy từ AniList).
    const rows = sheet.rows.length ? sheet.rows : (raw && raw.ps || []).map((p) => ({
      nen_tang: p.n, link_xem: p.u === '#' ? '' : p.u, ngon_ngu: p.lang, gio_tap1_vn: toVn(p.first),
      long_tieng: p.dub ? 'x' : '', free: p.free ? 'x' : '',
    }));
    if (!rows.length) rows.push({ nen_tang: '', ngon_ngu: 'Vietsub' });

    $('f-title').textContent = sheet.ten_viet || (raw ? raw.t : `Phim ${id}`);
    $('f-meta').innerHTML = `AniList ${id}${raw ? ' · ' + esc(seasonName(raw.s)) + ' · ' + esc(raw.alt || '') : ''}` +
      (sheet.rows.length ? ` · ${sheet.rows.length} dòng trong Sheet` : ' · <span class="warn-text">chưa có trong Sheet, sẽ tạo dòng khi lưu</span>');
    $('f-link').href = `https://a4vf.net/phim/${id}`;
    $('f-ten').value = sheet.ten_viet;
    $('f-ten-hint').textContent = raw ? `Để trống thì web dùng tên AniList: ${raw.en || raw.alt || raw.t}` : '';
    $('f-mota').value = sheet.mo_ta;
    $('f-mota-hint').textContent = '';
    $('f-an').checked = sheet.an;
    $('rows').innerHTML = rows.map(rowHtml).join('');
    $('form').hidden = false;
    $('bar').hidden = false;
    $('preview').hidden = false;
    setStatus('');
    renderList();
    renderPreview();
    if (!sheet.mo_ta && raw && raw.s) {
      run('layMoTaWeb', raw.s, id).then((text) => {
        if (current && current.id === id && text) $('f-mota-hint').textContent = `Để trống thì web giữ nội dung đang hiện: ${text.slice(0, 220)}${text.length > 220 ? '…' : ''}`;
      }).catch(() => {});
    }
  }

  $('add-row').addEventListener('click', () => {
    const rows = readRows();
    rows.push({ nen_tang: '', ngon_ngu: 'Vietsub' });
    $('rows').innerHTML = rows.map(rowHtml).join('');
    dirty = true;
    renderPreview();
    $('rows').lastElementChild.querySelector('[data-f="nen_tang"]').focus();
  });
  $('rows').addEventListener('click', (e) => {
    if (!e.target.closest('[data-remove]')) return;
    e.target.closest('.row').remove();
    dirty = true;
    renderPreview();
  });
  $('form').addEventListener('input', () => { dirty = true; renderPreview(); });
  $('form').addEventListener('submit', (e) => e.preventDefault());
  $('f-an').addEventListener('change', () => { dirty = true; renderPreview(); });

  function renderPreview() {
    if (!current) return;
    const raw = current.raw;
    const rows = readRows().filter((r) => r.nen_tang && !r.het_ban_quyen);
    const main = rows[0];
    $('p-img').src = raw && raw.img ? raw.img : '';
    $('p-title').textContent = $('f-ten').value.trim() || (raw ? raw.t : '');
    const first = main ? vnMs(main.gio_tap1_vn) : NaN;
    const now = Date.now();
    $('p-status').textContent = $('f-an').checked ? 'Đang ẩn khỏi web' : !rows.length ? 'Chưa có nơi xem' : !Number.isNaN(first) && first > now ? 'Sắp chiếu' : 'Đang chiếu / đã chiếu';
    $('p-time').textContent = Number.isNaN(first) ? '' : 'Tập 1: ' + new Date(first).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'short', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
    const tags = [];
    rows.forEach((r) => {
      tags.push(`<span class="tag blue">${esc(r.ngon_ngu || 'Vietsub')}</span>`);
      if (r.long_tieng) tags.push('<span class="tag">Lồng tiếng</span>');
      if (r.free) tags.push('<span class="tag">Free</span>');
      tags.push(`<span class="tag">${esc(r.nen_tang)}</span>`);
    });
    $('p-tags').innerHTML = [...new Set(tags)].join('');
  }

  // ---------- Lưu ----------
  function setStatus(text, kind) {
    $('status').textContent = text;
    $('status').className = 'status' + (kind ? ' ' + kind : '');
  }

  $('save').addEventListener('click', async () => {
    if (!current) return;
    const rows = readRows();
    const missing = rows.findIndex((r) => !r.nen_tang);
    if (missing >= 0) { setStatus(`Hàng ${missing + 1} chưa có tên nền tảng.`, 'bad'); return; }
    const badTime = rows.find((r) => r.gio_tap1_vn && Number.isNaN(vnMs(r.gio_tap1_vn)));
    if (badTime) { setStatus(`Giờ tập 1 "${badTime.gio_tap1_vn}" cần dạng 2027-01-12 22:00.`, 'bad'); return; }
    $('save').disabled = true;
    setStatus('Đang lưu…');
    try {
      const result = await run('luuPhim', current.id, { ten_viet: $('f-ten').value, mo_ta: $('f-mota').value, an: $('f-an').checked, rows });
      dirty = false;
      const parts = ['Đã lưu vào Sheet.'];
      if (result.quick === 'ok') parts.push('Web đổi sau vài giây.');
      else if (result.quick === 'chua-cai-dat') parts.push('Chưa bật sửa nhanh (Cài đặt).');
      else parts.push(`Sửa nhanh lỗi (${result.quick.replace('loi:', '')}).`);
      if (result.capNhat === 'da-hen') parts.push('Google cập nhật sau ~20 phút.');
      else parts.push('Chưa có GitHub token, web chỉ cập nhật theo lịch 6 tiếng.');
      setStatus(parts.join(' '), result.quick === 'ok' ? 'ok' : 'warn');
      sheetIds.add(current.id);
      const id = current.id;
      dirty = false;
      await openShow(id); // nạp lại để có số dòng mới trong Sheet
      setStatus(parts.join(' '), result.quick === 'ok' ? 'ok' : 'warn');
    } catch (err) {
      setStatus(err.message, 'bad');
    } finally {
      $('save').disabled = false;
    }
  });
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- Cài đặt ----------
  function sStatus(text, kind) { $('s-status').textContent = text; $('s-status').className = 'status' + (kind ? ' ' + kind : ''); }
  async function loadSettings() {
    const s = await run('layCaiDat');
    $('s-github').textContent = s.github ? 'Đã có token: lưu xong là web tự cập nhật.' : 'Chưa có token: web chỉ cập nhật theo lịch 6 tiếng một lần.';
    $('s-key').textContent = s.khoa ? 'Đã tạo khoá. Bấm Kiểm tra để xem host đã nhận khoá chưa.' : 'Chưa có khoá sửa nhanh.';
    $('s-last').textContent = s.henCapNhat ? 'Đang hẹn cập nhật trong vài phút tới.' : s.lanCapNhat ? `Lần gửi gần nhất: ${new Date(s.lanCapNhat.at).toLocaleString('vi-VN')} (${s.lanCapNhat.ok ? 'thành công' : 'lỗi ' + s.lanCapNhat.code})` : '';
  }
  $('open-settings').addEventListener('click', () => { sStatus(''); $('s-key-box').hidden = true; $('settings').showModal(); loadSettings().catch((e) => sStatus(e.message, 'bad')); });
  $('s-close').addEventListener('click', () => $('settings').close());
  $('s-token-save').addEventListener('click', async () => {
    sStatus('Đang thử token…');
    try { await run('luuGithubToken', $('s-token').value); $('s-token').value = ''; sStatus('Đã lưu token.', 'ok'); loadSettings(); }
    catch (e) { sStatus(e.message, 'bad'); }
  });
  $('s-dispatch').addEventListener('click', async () => {
    sStatus('Đang gửi…');
    try { await run('guiCapNhatGithub'); sStatus('Đã gửi. Web cập nhật sau khoảng 20 phút.', 'ok'); loadSettings(); }
    catch (e) { sStatus(e.message, 'bad'); }
  });
  $('s-key-new').addEventListener('click', async () => {
    if (!window.confirm('Tạo khoá mới? Khoá cũ (nếu có) sẽ hết tác dụng cho tới khi bạn cập nhật secret trên GitHub.')) return;
    try { $('s-key-value').value = await run('taoKhoaSuaNhanh'); $('s-key-box').hidden = false; sStatus(''); loadSettings(); }
    catch (e) { sStatus(e.message, 'bad'); }
  });
  $('s-key-copy').addEventListener('click', () => {
    $('s-key-value').select();
    try { navigator.clipboard.writeText($('s-key-value').value).then(() => sStatus('Đã chép khoá.', 'ok'), () => document.execCommand('copy')); }
    catch (e) { document.execCommand('copy'); }
  });
  $('s-key-test').addEventListener('click', async () => {
    sStatus('Đang kiểm tra…');
    try {
      const r = await run('kiemTraSuaNhanh');
      if (r === 'ok') sStatus('Host đã nhận khoá. Sửa nhanh đang hoạt động.', 'ok');
      else if (r === 'chua-cai-dat') sStatus('Chưa tạo khoá.', 'warn');
      else if (r.indexOf('chua-co-khoa') >= 0) sStatus('Host chưa có khoá: kiểm tra secret QUAN_TRI_KEY rồi chờ web build lại.', 'warn');
      else if (r.indexOf('sai-chu-ky') >= 0) sStatus('Khoá trên host khác khoá ở đây: dán lại secret QUAN_TRI_KEY rồi build lại.', 'bad');
      else sStatus('Lỗi: ' + r, 'bad');
    } catch (e) { sStatus(e.message, 'bad'); }
  });

  // ---------- Khởi động ----------
  renderList();
  run('layIdTrongSheet').then((ids) => { sheetIds = new Set(ids); renderList(); }).catch((e) => setStatus(e.message, 'bad'));
})();

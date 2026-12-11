/* Trang "Danh sách": xem, sửa và chia sẻ danh sách anime nằm trong link (js/domain/share-list.js). */

import { emptyState, icon, poster, sakuraLoader } from '../components/common.js';
import { archiveCard, showCard } from '../components/show-card.js';
import { loadArchiveIndex, loadArchiveSynopsis, loadSynopsis } from '../domain/archive.js';
import { listPath, MAX_LIST_TITLE, moveItem, readList } from '../domain/share-list.js';
import { html, mount } from '../lib/html.js';
import { PATHS } from '../lib/paths.js';
import { notify } from '../ui/feedback.js';
import { SITE_NAME } from '../config.js';

const DEFAULT_TITLE = 'Danh sách anime';

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function mountShareList(outlet, { catalog }) {
  // Gắn sự kiện vào khung riêng của trang, không vào #main dùng chung, để chuyển trang không cộng dồn sự kiện.
  mount(outlet, html`<div class="share-list-page"></div>`);
  const root = outlet.firstElementChild;
  let { title, ids } = readList(location.search);
  let editing = new URLSearchParams(location.search).has('sua');
  let archive = null;

  // Mở từ nút "Tạo danh sách" thì vào thẳng chế độ sửa, rồi bỏ ?sua khỏi link để chia sẻ cho gọn.
  const save = () => {
    history.replaceState(null, '', listPath({ title, ids }));
    document.title = `${title || DEFAULT_TITLE} | ${SITE_NAME}`;
  };
  if (editing) save();

  const byId = new Map(catalog.shows.map((show) => [show.id, show]));
  const needsArchive = () => ids.some((id) => !byId.has(id));

  /** Phim trong data.js có thẻ đầy đủ; phim mùa cũ lấy thẻ gọn từ kho.json. Mã không tìm thấy thì bỏ qua. */
  function itemsOf() {
    return ids.map((id) => {
      if (byId.has(id)) return { id, show: byId.get(id) };
      const item = archive?.find((entry) => entry.id === id);
      return item ? { id, item } : null;
    }).filter(Boolean);
  }

  function loadMissingSynopses(items) {
    const pending = items.map(({ show, item }) => show ?? item).filter((entry) => entry.synopsisPending && !entry.synopsisLoading);
    if (!pending.length) return;
    pending.forEach((entry) => { entry.synopsisLoading = true; });
    Promise.all(items.filter(({ show, item }) => pending.includes(show ?? item))
      .map(({ show, item }) => (show ? loadSynopsis(show) : loadArchiveSynopsis(item))))
      .then(() => { if (root.isConnected) render(); });
  }

  const header = (count) => html`
    <header class="share-list__head">
      <div class="share-list__heading">
        ${editing
          ? html`<label class="visually-hidden" for="share-list-title">Tên danh sách</label>
            <input class="form-control share-list__title-input" id="share-list-title" type="text" maxlength="${MAX_LIST_TITLE}"
              placeholder="Đặt tên, ví dụ: Trọn bộ Bleach" value="${title}" autocomplete="off">`
          : html`<h1 class="share-list__title" tabindex="-1">${title || DEFAULT_TITLE}</h1>`}
        <p class="share-list__meta">${count} anime · danh sách tạo trên A4VFamily</p>
      </div>
      <div class="share-list__actions">
        ${editing
          ? html`<button class="btn btn-accent" type="button" data-list-action="done">${icon('check')}Xong</button>`
          : html`
            <button class="btn" type="button" data-list-action="edit">${icon('edit')}Sửa</button>
            ${navigator.share ? html`<button class="btn" type="button" data-list-action="share">${icon('share')}Chia sẻ</button>` : ''}
            <button class="btn btn-accent" type="button" data-list-action="copy">${icon('content_copy')}Sao chép link</button>`}
      </div>
    </header>`;

  const editRow = ({ id, show, item }, index, total) => {
    const entry = show ?? item;
    return html`
      <li class="share-list__row">
        <span class="share-list__index">${index + 1}</span>
        ${poster(entry, 'share-list__thumb')}
        <span class="share-list__name">${entry.title}</span>
        <span class="share-list__row-actions">
          <button class="btn btn-icon" type="button" data-move="${id}" data-step="-1" aria-label="Đưa ${entry.title} lên" ${index === 0 ? 'disabled' : ''}>${icon('arrow_upward')}</button>
          <button class="btn btn-icon" type="button" data-move="${id}" data-step="1" aria-label="Đưa ${entry.title} xuống" ${index === total - 1 ? 'disabled' : ''}>${icon('arrow_downward')}</button>
          <button class="btn btn-icon" type="button" data-remove="${id}" aria-label="Bỏ ${entry.title} khỏi danh sách">${icon('close')}</button>
        </span>
      </li>`;
  };

  function render() {
    if (!ids.length) {
      mount(root, html`
        <h1 class="visually-hidden" tabindex="-1">${DEFAULT_TITLE}</h1>
        ${emptyState('search_off', html`Danh sách đang trống. Vào <a href="${PATHS.search}">Tìm anime</a>, tìm phim rồi bấm <strong>Tạo danh sách từ kết quả</strong> để có link chia sẻ.`)}`);
      return;
    }
    if (needsArchive() && !archive) {
      mount(root, html`<h1 class="visually-hidden" tabindex="-1">${title || DEFAULT_TITLE}</h1>${sakuraLoader('Đang tải danh sách…')}`);
      return;
    }
    const items = itemsOf();
    const missing = ids.length - items.length;
    const now = Date.now();
    loadMissingSynopses(items);
    const focusedId = document.activeElement?.closest?.('.share-list') ? document.activeElement.id : '';
    mount(root, html`
      <section class="share-list">
        ${header(items.length)}
        ${missing ? html`<p class="share-list__note">${icon('info')}${missing} phim trong link không còn trên website nên được ẩn đi.</p>` : ''}
        ${editing
          ? html`<p class="share-list__hint">Dùng mũi tên để đổi thứ tự, dấu × để bỏ phim. Link trên thanh địa chỉ tự cập nhật theo.</p>
            <ol class="share-list__rows list-unstyled">${items.map((entry, index) => editRow(entry, index, items.length))}</ol>`
          : html`<ul class="season-grid list-unstyled">${items.map(({ show, item }) => (show
            ? showCard(show, now, { synopsis: true })
            : archiveCard(item, { synopsis: true })))}</ul>`}
      </section>`);
    if (focusedId) root.querySelector(`#${focusedId}`)?.focus();
  }

  root.addEventListener('input', ({ target }) => {
    if (target.id !== 'share-list-title') return;
    title = target.value;
    save();
  });

  root.addEventListener('click', async (event) => {
    const move = event.target.closest('[data-move]');
    const remove = event.target.closest('[data-remove]');
    const action = event.target.closest('[data-list-action]')?.dataset.listAction;
    if (move) {
      const index = ids.indexOf(Number(move.dataset.move));
      ids = moveItem(ids, index, Number(move.dataset.step));
      save();
      render();
      root.querySelector(`[data-move="${move.dataset.move}"][data-step="${move.dataset.step}"]:not([disabled])`)?.focus();
    } else if (remove) {
      ids = ids.filter((id) => id !== Number(remove.dataset.remove));
      save();
      render();
    } else if (action === 'edit' || action === 'done') {
      editing = action === 'edit';
      render();
      root.querySelector(editing ? '#share-list-title' : '[data-list-action="copy"]')?.focus();
    } else if (action === 'copy') {
      const copied = await copyText(location.href);
      notify(copied
        ? html`Đã sao chép link danh sách. Dán vào Facebook, Zalo hay Discord để chia sẻ.`
        : html`Trình duyệt không cho sao chép. Hãy sao chép link trên thanh địa chỉ.`);
    } else if (action === 'share') {
      navigator.share({ title: title || DEFAULT_TITLE, url: location.href }).catch(() => {});
    }
  });

  render();
  if (needsArchive()) {
    loadArchiveIndex().then((items) => {
      archive = items;
      if (root.isConnected) render();
    });
  }
  return { refresh: render };
}

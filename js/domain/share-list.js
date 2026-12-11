/* Danh sách anime chia sẻ bằng link: toàn bộ danh sách nằm trong đường dẫn, không cần máy chủ.
   /danh-sach?ten=Tron-bo-Bleach&phim=269,41467,116674. File này không đụng tới DOM. */

import { PATHS } from '../lib/paths.js';

export const MAX_LIST_SHOWS = 100;
export const MAX_LIST_TITLE = 60;

const cleanTitle = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_LIST_TITLE);

/** Bỏ mã sai và mã trùng, giữ thứ tự. */
function cleanIds(ids) {
  const seen = new Set();
  return ids.map(Number).filter((id) => Number.isInteger(id) && id > 0 && !seen.has(id) && seen.add(id)).slice(0, MAX_LIST_SHOWS);
}

export function readList(search) {
  const params = new URLSearchParams(search);
  return {
    title: cleanTitle(params.get('ten')),
    ids: cleanIds((params.get('phim') ?? '').split(',')),
  };
}

/** Dấu phẩy để nguyên cho link dễ đọc; tên danh sách được mã hoá như thường. */
export function listPath({ title, ids }) {
  const params = new URLSearchParams();
  const name = cleanTitle(title);
  if (name) params.set('ten', name);
  const query = params.toString();
  const shows = cleanIds(ids).join(',');
  return `${PATHS.list}?${query ? `${query}&` : ''}phim=${shows}`;
}

export function moveItem(ids, index, step) {
  const target = index + step;
  if (target < 0 || target >= ids.length) return ids;
  const next = [...ids];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

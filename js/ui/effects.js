/* Hiệu ứng trang trí nhẹ: sao bùng lên khi theo dõi phim. Tự tắt khi máy bật chế độ giảm chuyển động.
   (Hiệu ứng hoa, lá, tuyết rơi theo mùa đã bỏ vì làm trang chậm.) */

import { VICHAN } from '../components/common.js';
import { isFollowing } from '../domain/follow.js';

const BURST_COLORS = ['#ffc53d', '#ff7ab8', '#7cc2f2', '#6fcf8f'];
const BURST_DOTS = 10;

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function burstAt(rect) {
  const burst = document.createElement('span');
  burst.className = 'star-burst';
  burst.setAttribute('aria-hidden', 'true');
  burst.style.left = `${rect.left + rect.width / 2}px`;
  burst.style.top = `${rect.top + rect.height / 2}px`;
  for (let i = 0; i < BURST_DOTS; i += 1) {
    const dot = document.createElement('i');
    dot.style.setProperty('--angle', `${(360 / BURST_DOTS) * i}deg`);
    dot.style.background = BURST_COLORS[i % BURST_COLORS.length];
    burst.append(dot);
  }
  document.body.append(burst);
  setTimeout(() => burst.remove(), 700);
}

/** Bắt ở pha capture để lấy vị trí nút trước khi trang vẽ lại, rồi chỉ bùng khi phim vừa được thêm vào theo dõi. */
function initFollowBurst() {
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-follow]');
    if (!button || reduceMotion.matches) return;
    const id = Number(button.dataset.follow);
    const rect = button.getBoundingClientRect();
    setTimeout(() => {
      if (isFollowing(id)) burstAt(rect);
    });
  }, true);
}

/** Mùng 1 Tết âm lịch các năm tới. Hết bảng thì Vi-chan chỉ không cầm lì xì nữa, web vẫn chạy bình thường. */
const TET = { 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03', 2031: '01-23' };
const DAY = 86_400_000;

/** Vi-chan ở chân trang đổi trang phục theo dịp: Noel, rét đầu năm, Tết, hè, còn lại là vẫy tay chào. */
export function seasonalVichan(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const tet = TET[year] ? new Date(`${year}-${TET[year]}T00:00:00`) : null;
  if (tet && now >= tet - 14 * DAY && now < tet.getTime() + 10 * DAY) return 'li-xi';
  if (month === 12 && day <= 25) return 'noel';
  if (month === 12 || month === 1) return 'co-ro';
  if (month >= 5 && month <= 8) return 'quat';
  return 'chao';
}

function initFooterMascot() {
  const img = document.querySelector('[data-vichan-season]');
  if (!img) return;
  const name = seasonalVichan();
  const [width, height] = VICHAN[name];
  Object.assign(img, { src: `/images/vi-chan/${name}.webp`, width, height });
}

export function initEffects() {
  initFollowBurst();
  initFooterMascot();
  // Xoá lựa chọn bật/tắt hiệu ứng mùa cũ còn lưu trong trình duyệt.
  try { localStorage.removeItem('a4vf_season_effect'); } catch { /* bỏ qua */ }
}

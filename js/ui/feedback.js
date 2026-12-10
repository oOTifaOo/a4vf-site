/* Thông báo nhanh (toast) và các thao tác toàn trang dùng chúng. */

import { vichan } from '../components/common.js';
import { isFollowing, toggleFollow } from '../domain/follow.js';
import { html, mount } from '../lib/html.js';

const { Toast } = window.bootstrap;

export function notify(template) {
  const toast = document.querySelector('#app-toast');
  mount(toast.querySelector('.toast-body'), template);
  Toast.getOrCreateInstance(toast).show();
  return toast;
}

function handleFollow(button, onFollowChange) {
  const id = Number(button.dataset.follow);
  const saved = toggleFollow(id);
  onFollowChange(id);
  if (!saved) notify(html`Trình duyệt không cho lưu danh sách, nên sẽ mất khi tải lại trang.`);
  else if (isFollowing(id)) firstFollowTip();
}

/** Chỉ lần theo dõi đầu tiên: Vi-chan chỉ chỗ xem lại danh sách. Sau đó không làm phiền nữa. */
const FOLLOW_TIP_KEY = 'a4vf_follow_tip';
function firstFollowTip() {
  try {
    if (localStorage.getItem(FOLLOW_TIP_KEY)) return;
    localStorage.setItem(FOLLOW_TIP_KEY, '1');
  } catch { return; }
  notify(html`<span class="vichan-toast">${vichan('like', 'vichan-toast__mascot', { lazy: false })}
    <span><strong>Đã lưu vào Phim của tôi!</strong><br>Bấm nút ngôi sao ở bộ lọc để xem riêng các phim bạn theo dõi.</span></span>`);
}

export function initPageActions({ onFollowChange }) {
  document.addEventListener('click', (event) => {
    const follow = event.target.closest('[data-follow]');
    if (follow) {
      event.preventDefault();
      handleFollow(follow, onFollowChange);
      return;
    }

    if (event.target.closest('[data-no-link]')) {
      event.preventDefault();
      notify(html`Chưa có link xem`);
    }

    if (event.target.closest('[aria-disabled="true"]')) event.preventDefault();

    if (event.target.closest('[data-skip-link]')) {
      event.preventDefault();
      document.querySelector('#main').focus();
    }
  });
}

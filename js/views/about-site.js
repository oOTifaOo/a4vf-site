/* "Về website" (/ve-website): website làm gì, xem phim thế nào. Dùng chung kiểu dáng .about với trang Giới thiệu nhóm. */

import { externalLink, icon, vichan } from '../components/common.js';
import { CONTACT_EMAIL, PLATFORM_PAGES, REPORT_ENDPOINT, SITE_NAME } from '../config.js';
import { ABOUT_SITE as page } from '../content/about-site.js';
import { html, mount } from '../lib/html.js';
import { PATHS, platformPath } from '../lib/paths.js';

const heading = (kana, id, title) => html`
  <header class="about-heading">
    <span class="about-heading__kana" lang="ja" aria-hidden="true">${kana}</span>
    <h2 id="${id}">${title}</h2>
  </header>`;

export function mountAboutSite(root) {
  mount(root, html`
    <div class="about">
      <section class="about-hero">
        <div class="about-hero__lines" aria-hidden="true"></div>
        <div class="about-hero__copy">
          <p class="about-hero__tag">${page.tagline}</p>
          <h1 class="about-site__title" tabindex="-1">${page.title} <span>${page.titleAccent}</span></h1>
          <p class="about-hero__intro">${page.intro}</p>
          <div class="about-hero__actions">
            <a class="about-button about-button--yellow" href="${PATHS.home}">Xem lịch hôm nay</a>
            <a class="about-button" href="${PATHS.search}">Tìm anime</a>
          </div>
        </div>
        <div class="about-hero__art about-site__art">${vichan('chao', 'about-site__mascot', { lazy: false })}</div>
      </section>

      <section class="about-section" aria-labelledby="cach-xem">
        ${heading('視聴', 'cach-xem', 'Xem phim trên website thế nào?')}
        <div class="about-services">
          ${page.ways.map((item) => html`
            <article class="about-panel about-service">
              <span class="about-service__kana" lang="ja" aria-hidden="true">${item.kana}</span>
              ${icon(item.icon)}
              <h3>${item.title}</h3>
              <p>${item.text}</p>
            </article>`)}
        </div>
      </section>

      <section class="about-section" aria-labelledby="nen-tang">
        ${heading('配信', 'nen-tang', 'Các nền tảng đang được cập nhật')}
        <div class="about-panel about-schedule">
          <p>Chọn nền tảng để xem danh sách phim và giờ chiếu theo giờ Việt Nam.</p>
          <p class="about-schedule__links">
            ${PLATFORM_PAGES.map((platform) => html`<a href="${platformPath(platform.slug)}">${platform.label}</a>`)}
          </p>
        </div>
      </section>

      <section class="about-section about-section--band" aria-labelledby="nguyen-tac">
        ${heading('約束', 'nguyen-tac', 'Website hoạt động theo nguyên tắc nào?')}
        <ol class="about-reasons list-unstyled">
          ${page.promises.map((item, index) => html`
            <li>
              <span class="about-reasons__number" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
              <div><h3>${item.title}</h3><p>${item.text}</p></div>
            </li>`)}
        </ol>
      </section>

      <section class="about-section" aria-labelledby="gop-y">
        ${heading('連絡', 'gop-y', page.contactTitle)}
        <div class="about-panel">
          <p>${page.contactText}</p>
          <div class="about-hero__actions">
            ${REPORT_ENDPOINT ? html`<button class="about-button about-button--yellow" type="button" data-report="site">Gửi góp ý</button>` : ''}
            <a class="about-button" ${externalLink('https://www.facebook.com/a4vfamily')}>Facebook ${SITE_NAME}</a>
          </div>
          <p class="about-site__note">Hoặc gửi email tới <span class="user-select-all">${CONTACT_EMAIL}</span>. Website do nhóm dịch ${SITE_NAME} thực hiện, <a href="${PATHS.about}">xem giới thiệu về nhóm</a>.</p>
        </div>
      </section>
    </div>`);
  return null;
}

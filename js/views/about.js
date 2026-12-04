/* "Giới thiệu": hồ sơ nhóm A4VFamily theo phong cách trang truyện tranh, bản tiếng Việt (/gioi-thieu) và tiếng Anh (/en/about). */

import { externalLink, icon } from '../components/common.js';
import { ABOUT_PAGE } from '../content/about.js';
import { ABOUT_PAGE_EN } from '../content/about-en.js';
import { PLATFORM_PAGES, SITE_NAME } from '../config.js';
import { html, mount } from '../lib/html.js';
import { PATHS, platformPath } from '../lib/paths.js';

const IMAGE_ROOT = '/images/gioi-thieu';

function sectionTitle(kana, title, note = '') {
  return html`
    <header class="about-heading">
      <span class="about-heading__kana" aria-hidden="true">${kana}</span>
      <h2>${title}</h2>
      ${note ? html`<p>${note}</p>` : ''}
    </header>`;
}

const hero = ({ tagline, intro, labels: t }) => html`
  <section class="about-hero">
    <div class="about-hero__lines" aria-hidden="true"></div>
    <div class="about-hero__copy">
      <p class="about-hero__tag">${tagline}</p>
      <h1 tabindex="-1">${t.greeting} <span>${SITE_NAME}</span>!</h1>
      <p class="about-hero__intro">${intro}</p>
      <div class="about-hero__actions">
        <a class="about-button about-button--yellow" href="#du-an">${t.seeWorks}</a>
        <a class="about-button" href="#lien-he">${t.contactUs}</a>
      </div>
    </div>
    <div class="about-hero__art">
      <p class="about-bubble" aria-hidden="true"><span lang="ja">よろしく!</span></p>
      <img class="about-hero__logo" src="${IMAGE_ROOT}/logo-a4v.webp" width="700" height="330" alt="${t.logoAlt}" fetchpriority="high">
      <img class="about-hero__mascot" src="${IMAGE_ROOT}/linh-vat.webp" width="300" height="300" alt="">
    </div>
  </section>`;

/** Chọn ngôn ngữ ngay dưới banner: Tiếng Việt (mặc định, /gioi-thieu) hoặc English (/en/about). */
const LANGUAGES = [
  { code: 'vi', label: 'Tiếng Việt', short: 'VI', path: PATHS.about },
  { code: 'en', label: 'English', short: 'EN', path: PATHS.aboutEn },
];

const languageSwitch = (current, t) => html`
  <nav class="about-lang-switch" aria-label="${t.languageNav}">
    ${icon('translate')}
    ${LANGUAGES.map((item) => html`
      <a href="${item.path}" hreflang="${item.code}" lang="${item.code}" ${item.code === current ? html`aria-current="page"` : ''}>
        <span class="about-lang-switch__code" aria-hidden="true">${item.short}</span>${item.label}
      </a>`)}
  </nav>`;

const stats = (items) => html`
  <ul class="about-stats list-unstyled">
    ${items.map((item) => html`
      <li><strong>${item.value}</strong><span>${item.label}</span></li>`)}
  </ul>`;

const journey = (items, t) => html`
  <section class="about-section" aria-labelledby="hanh-trinh">
    ${sectionTitle('物語', html`<span id="hanh-trinh">${t.journey}</span>`)}
    <ol class="about-journey list-unstyled">
      ${items.map((item) => html`
        <li class="about-panel">
          <span class="about-journey__year">${item.year}</span>
          <h3>${item.title}</h3>
          <p>${item.text}</p>
        </li>`)}
    </ol>
  </section>`;

const services = (items, t) => html`
  <section class="about-section" aria-labelledby="dich-vu">
    ${sectionTitle('仕事', html`<span id="dich-vu">${t.services}</span>`)}
    <div class="about-services">
      ${items.map((item) => html`
        <article class="about-panel about-service">
          <span class="about-service__kana" aria-hidden="true">${item.kana}</span>
          ${icon(item.icon)}
          <h3>${item.title}</h3>
          <p>${item.text}</p>
          ${item.tags?.length ? html`<ul class="about-tags list-unstyled">${item.tags.map((tag) => html`<li>${tag}</li>`)}</ul>` : ''}
        </article>`)}
    </div>
  </section>`;

const reasons = (items, t) => html`
  <section class="about-section about-section--band" aria-labelledby="ly-do">
    ${sectionTitle('強み', html`<span id="ly-do">${t.reasons}</span>`)}
    <ol class="about-reasons list-unstyled">
      ${items.map((item, index) => html`
        <li>
          <span class="about-reasons__number" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
          <div><h3>${item.title}</h3><p>${item.text}</p></div>
        </li>`)}
    </ol>
  </section>`;

const partners = (items, t) => html`
  <section class="about-section" aria-labelledby="doi-tac">
    ${sectionTitle('仲間', html`<span id="doi-tac">${t.partners}</span>`)}
    <ul class="about-partners list-unstyled">
      ${items.map((item) => html`
        <li>
          ${item.file ? html`<img src="${IMAGE_ROOT}/doi-tac-${item.file}.webp" alt="${t.partnerLogo} ${item.name}" loading="lazy" decoding="async">` : ''}
          <span>${item.name}</span>
        </li>`)}
    </ul>
  </section>`;

const workCard = (work, t) => html`
  <li class="about-work">
    <img src="${work.image || `${IMAGE_ROOT}/${work.file}.webp`}" width="320" height="450" alt="${t.poster} ${work.title}" loading="lazy" decoding="async" referrerpolicy="no-referrer">
    <h4>${work.title}</h4>
    ${work.note ? html`<p class="about-work__note">${work.note}</p>` : ''}
    ${work.platforms ? html`<p class="about-work__platforms">${work.platforms}</p>` : ''}
  </li>`;

const works = ({ series, movies, labels: t }) => html`
  <section class="about-section" id="du-an" aria-labelledby="du-an-title">
    ${sectionTitle('作品', html`<span id="du-an-title">${t.works}</span>`, t.worksNote)}
    <h3 class="about-works-title">${t.series}</h3>
    <ul class="about-works list-unstyled">${series.map((work) => workCard(work, t))}</ul>
    <h3 class="about-works-title">${t.movies}</h3>
    <ul class="about-works list-unstyled">${movies.map((work) => workCard(work, t))}</ul>
  </section>`;

const schedule = (sources, t) => html`
  <section class="about-section" aria-labelledby="ve-lich-chieu">
    ${sectionTitle('予定', html`<span id="ve-lich-chieu">${t.schedule}</span>`)}
    <div class="about-panel about-schedule">
      <p>${SITE_NAME} ${t.scheduleIntro}</p>
      <ul>${sources.map((item) => html`<li><strong>${item.title}</strong> ${item.text}</li>`)}</ul>
      <p>${t.scheduleTime}</p>
      <p class="about-schedule__links">
        <a href="${PATHS.home}">${t.seeSchedule}</a>
        ${PLATFORM_PAGES.map((platform) => html`<a href="${platformPath(platform.slug)}">${platform.label}</a>`)}
      </p>
    </div>
  </section>`;

const contact = ({ email, facebook }, t) => html`
  <section class="about-contact" id="lien-he" aria-labelledby="lien-he-title">
    <div class="about-contact__copy">
      <span class="about-heading__kana" aria-hidden="true">連絡</span>
      <h2 id="lien-he-title">${t.contactTitle}</h2>
      <p>${t.contactText}</p>
      <ul class="list-unstyled">
        <li>${icon('mail')}<span class="user-select-all">${email}</span></li>
        <li>${icon('public')}<a ${externalLink(facebook)}>Facebook ${SITE_NAME}</a></li>
      </ul>
    </div>
    <img src="${IMAGE_ROOT}/pho-dem.webp" width="735" height="1306" alt="${t.nightAlt}" loading="lazy" decoding="async">
  </section>`;

/** lang: 'vi' (mặc định) hoặc 'en'. Thanh menu chung của web vẫn là tiếng Việt. */
export function mountAbout(root, lang = 'vi') {
  const page = lang === 'en' ? ABOUT_PAGE_EN : ABOUT_PAGE;
  const t = page.labels;
  mount(root, html`
    <div class="about" lang="${page.lang}">
      ${hero(page)}
      ${languageSwitch(page.lang, t)}
      ${stats(page.stats)}
      ${journey(page.journey, t)}
      ${services(page.services, t)}
      ${reasons(page.reasons, t)}
      ${partners(page.partners, t)}
      ${works(page)}
      ${schedule(page.sources, t)}
      ${contact(page.contact, t)}
    </div>`);
  return null;
}

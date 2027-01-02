/* Điểm khởi động: đọc dữ liệu rồi nối mỗi đường dẫn với một view. */

import { emptyState } from './components/common.js';
import { notFoundPage } from './components/not-found.js';
import { PLATFORM_PAGES } from './config.js';
import { loadArchivedIds, loadArchivedShow, loadSeasonIfArchived, loadSynopsis } from './domain/archive.js';
import { defaultSeason, loadCatalog } from './domain/catalog.js';
import { isFollowing } from './domain/follow.js';
import { worksOf } from './domain/people.js';
import { aboutEnSeo, aboutSeo, aboutSiteSeo, homeSeo, mineSeo, notFoundSeo, personSeo, platformSeo, searchSeo, seasonSeo, shareListSeo, showSeo, tierListSeo } from './domain/seo.js';
import { html, mount } from './lib/html.js';
import { hasVietnameseRelease, legacyHashPath, PATHS, seasonKeyFromSlug, showPath } from './lib/paths.js';
import { initAnalytics, trackPageView } from './ui/analytics.js';
import { initEffects } from './ui/effects.js';
import { initPageActions } from './ui/feedback.js';
import { initImageFallbacks } from './ui/images.js';
import { initInstall } from './ui/install.js';
import { initReports } from './ui/report.js';
import { applySeo } from './ui/seo.js';
import { initThemeToggle } from './ui/theme.js';
import { clearTooltips, initTooltips } from './ui/tooltips.js';
import { mountAbout } from './views/about.js';
import { mountAboutSite } from './views/about-site.js';
import { mountDetail } from './views/detail.js';
import { mountHome } from './views/home.js';
import { mountPerson } from './views/person.js';
import { mountPlatform, platformShows } from './views/platform.js';
import { mountSearch } from './views/search.js';
import { mountShareList } from './views/share-list.js';
import { readList } from './domain/share-list.js';
import { mountTierList } from './views/tier-list.js';
import { mountSeasonList } from './views/season-list.js';

const outlet = document.querySelector('#main');

/** Bộ lọc được giữ khi chuyển trang, nhưng không giữ khi tải lại. */
const state = {
  home: { language: 'vi', free: false, mine: false },
  list: { language: 'all', free: false, mine: false, sort: 'views', seasonKey: '', query: '' },
  search: { query: '', genre: '', platform: '', season: '', free: false, language: 'vi', limit: 24 },
  tier: { language: null, mine: false, query: '', withTitles: true },
};

let catalog;
let activeView = null;
let backPath = PATHS.seasons;
let firstRoute = true;

const context = () => ({ catalog, state });

function currentSeasonSeo() {
  const season = catalog.seasons.find(({ key }) => key === state.list.seasonKey) ?? catalog.seasons[0];
  const shows = catalog.shows.filter((show) => show.season === season.key && !show.nsfw);
  return seasonSeo(season, shows.length, shows.filter((show) => hasVietnameseRelease(show.filterLanguages, show.nsfw)));
}

const platformOf = (slug) => PLATFORM_PAGES.find((platform) => platform.slug === slug);

function mountNotFound() {
  mount(outlet, notFoundPage());
  return null;
}

/** Phim cũ chưa có trong data.js: giữ nội dung dựng sẵn, tải dữ liệu mùa đó rồi vẽ lại. */
const archiveChecked = new Set();
const tierSeasonsLoaded = new Set();

function renderShow(id) {
  const show = catalog.shows.find((item) => item.id === id);
  if (!show && !archiveChecked.has(id)) {
    archiveChecked.add(id);
    loadArchivedShow(catalog, id).finally(route);
    return null;
  }
  if (show?.synopsisPending) {
    // Giữ nội dung đang hiện cho tới khi có mô tả, rồi vẽ lại như lần vào trang đầu tiên.
    const wasFirstRoute = firstRoute;
    loadSynopsis(show).finally(() => {
      firstRoute = wasFirstRoute;
      route();
    });
    return null;
  }
  // Tên phim đổi thì đường dẫn đổi theo, đường dẫn cũ tự chuyển sang đường dẫn đúng.
  if (show) history.replaceState(null, '', showPath(show.id, show.title));
  return mountDetail(outlet, { catalog, showId: id, backPath });
}

/** Phim mùa cũ của một dịch giả hoặc studio nằm ngoài data.js: tải các mùa đó trước khi dựng trang. */
const personWorks = new Map();

function personReady(id) {
  const person = catalog.people.get(id);
  if (!person) return true;
  if (!personWorks.has(id)) {
    const known = new Set(catalog.shows.map((show) => show.id));
    if (person.works.every((showId) => known.has(showId))) {
      personWorks.set(id, 'done');
    } else {
      personWorks.set(id, 'loading');
      loadArchivedIds(catalog, person.works).finally(() => {
        personWorks.set(id, 'done');
        route();
      });
    }
  }
  return personWorks.get(id) === 'done';
}

function showPageSeo(id) {
  const show = catalog.shows.find((item) => item.id === id);
  if (show?.synopsisPending) return null;
  if (!show) return archiveChecked.has(id) ? notFoundSeo(location.pathname) : null;
  return showSeo(show, catalog.seasons.find((season) => season.key === show.season), Date.now(), catalog.people);
}

/** Thêm trang: thêm một dòng ở đây, một file trong js/views, một link trong index.html và một đường dẫn trong js/lib/paths.js. */
const ROUTES = [
  {
    pattern: /^\/nen-tang\/([a-z0-9-]+)$/,
    nav: null,
    seo: ([, slug]) => {
      const platform = platformOf(slug);
      return platform ? platformSeo(platform, platformShows(catalog, platform)) : notFoundSeo(location.pathname);
    },
    render: ([, slug]) => (platformOf(slug) ? mountPlatform(outlet, context(), platformOf(slug)) : mountNotFound()),
  },
  {
    pattern: /^\/nhan-su\/([a-z0-9-]+)$/,
    nav: null,
    seo: ([, id]) => {
      const person = catalog.people.get(id);
      if (!person) return notFoundSeo(location.pathname);
      if (!personReady(id)) return null;
      const { translated, dubbed } = worksOf(person, catalog.shows);
      return personSeo(person, [...new Set([...translated, ...dubbed])]);
    },
    render: ([, id]) => {
      if (!catalog.people.has(id)) return mountNotFound();
      return personReady(id) ? mountPerson(outlet, context(), catalog.people.get(id)) : null;
    },
  },
  {
    pattern: /^\/gioi-thieu$/,
    nav: 'gioi-thieu',
    seo: aboutSeo,
    render: () => mountAbout(outlet),
  },
  {
    pattern: /^\/ve-website$/,
    nav: 've-website',
    seo: aboutSiteSeo,
    render: () => mountAboutSite(outlet),
  },
  {
    pattern: /^\/en\/about$/,
    nav: 'gioi-thieu',
    seo: aboutEnSeo,
    render: () => mountAbout(outlet, 'en'),
  },
  {
    pattern: /^\/mua\/([a-z]+-\d{4})$/,
    nav: 'lich-chieu',
    seo: currentSeasonSeo,
    render: ([, slug]) => {
      const key = seasonKeyFromSlug(slug);
      if (catalog.seasons.some((season) => season.key === key)) state.list.seasonKey = key;
      return mountSeasonList(outlet, context());
    },
  },
  {
    pattern: /^\/theo-mua$/,
    nav: 'lich-chieu',
    seo: currentSeasonSeo,
    render: () => mountSeasonList(outlet, context()),
  },
  {
    pattern: /^\/phim-cua-toi$/,
    nav: 'lich-chieu',
    seo: mineSeo,
    render: () => {
      state.list.mine = true;
      return mountSeasonList(outlet, context());
    },
  },
  {
    pattern: /^\/tier-list$/,
    nav: 'tier-list',
    seo: tierListSeo,
    render: () => {
      const seasonKey = seasonKeyFromSlug(new URLSearchParams(location.search).get('mua') ?? '');
      const view = mountTierList(outlet, context(), { seasonKey, shared: location.hash.slice(1) });
      // Mùa cũ không nằm trong data.js: tải xong thì vẽ lại.
      if (seasonKey && !tierSeasonsLoaded.has(seasonKey)) {
        tierSeasonsLoaded.add(seasonKey);
        loadSeasonIfArchived(catalog, seasonKey).then((added) => { if (added) route(); });
      }
      return view;
    },
  },
  {
    pattern: /^\/danh-sach$/,
    nav: 'tim-anime',
    seo: () => shareListSeo(readList(location.search).title),
    render: () => mountShareList(outlet, context()),
  },
  {
    pattern: /^\/tim-anime$/,
    nav: 'tim-anime',
    focus: '#search-query',
    seo: searchSeo,
    render: () => mountSearch(outlet, context()),
  },
  {
    pattern: /^\/phim\/(\d+)(?:-[a-z0-9-]*)?$/,
    nav: null,
    seo: ([, id]) => showPageSeo(Number(id)),
    render: ([, id]) => renderShow(Number(id)),
  },
  {
    pattern: /^\/(index\.html)?$/,
    nav: 'trang-chu',
    seo: homeSeo,
    render: () => mountHome(outlet, context()),
  },
  {
    pattern: /.*/,
    nav: null,
    seo: () => notFoundSeo(location.pathname),
    render: () => mountNotFound(),
  },
];

function markActiveNav(nav) {
  document.querySelectorAll('[data-nav]').forEach((link) => {
    if (link.dataset.nav === nav) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

function showRenderError(error) {
  console.error(error);
  mount(outlet, emptyState('error', `Lỗi hiển thị trang: ${error.message}. Hãy chụp màn hình gửi cho người hỗ trợ.`));
}

function route() {
  const path = location.pathname.replace(/\/+$/, '').replace(/\.html$/, '') || PATHS.home;
  const entry = ROUTES.find(({ pattern }) => pattern.test(path));
  const match = path.match(entry.pattern);

  clearTooltips();
  try {
    activeView = entry.render(match) ?? null;
    const seo = entry.seo(match);
    if (seo) {
      applySeo(seo);
      trackPageView();
    }
  } catch (error) {
    activeView = null;
    showRenderError(error);
    return;
  }

  markActiveNav(entry.nav);
  if (entry.nav) backPath = path;

  // Lần tải đầu giữ nguyên; các lần sau đưa focus tới trang mới.
  if (!firstRoute) {
    window.scrollTo(0, 0);
    outlet.querySelector(entry.focus ?? 'h1')?.focus({ preventScroll: true });
  }
  firstRoute = false;
}

function navigate(path) {
  if (path !== location.pathname) history.pushState(null, '', path);
  route();
}

/** Link nội bộ đổi trang ngay, không tải lại. Ctrl+bấm vẫn mở tab mới như link thường. */
function initInternalLinks() {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="/"]:not([href^="//"])');
    if (!link || link.target) return;
    event.preventDefault();
    navigate(link.getAttribute('href'));
  });
}

/** Link dạng #... của bản cũ được đổi sang đường dẫn mới. Trả về true nếu đã đổi. */
function redirectLegacyHash() {
  const path = legacyHashPath(location.hash);
  if (path) history.replaceState(null, '', path);
  return Boolean(path);
}

function onFollowChange(id) {
  const selector = `[data-follow="${id}"]`;
  const wasFocused = document.activeElement?.matches(selector);

  clearTooltips();
  activeView?.refresh?.();
  document.querySelectorAll(selector).forEach((button) => button.setAttribute('aria-pressed', isFollowing(id)));
  if (wasFocused) document.querySelector(selector)?.focus();
}

async function start() {
  initAnalytics();
  initThemeToggle();
  initTooltips();
  initImageFallbacks();
  initPageActions({ onFollowChange });
  initEffects();
  initInstall();
  initReports({ findShow: (id) => catalog?.shows.find((show) => show.id === id) ?? null });

  try {
    catalog = await loadCatalog();
  } catch (error) {
    console.error(error);
    mount(outlet, emptyState('cloud_off', 'Không tải được dữ liệu. Hãy tải lại trang.'));
    return;
  }

  state.list.seasonKey = defaultSeason(catalog, Date.now())?.key ?? '';
  redirectLegacyHash();
  // Đổi #... trên trang đang mở cũng phát popstate, và phát trước hashchange.
  addEventListener('popstate', () => {
    redirectLegacyHash();
    route();
  });
  addEventListener('hashchange', () => {
    if (redirectLegacyHash()) route();
  });
  initInternalLinks();
  route();
}

start();

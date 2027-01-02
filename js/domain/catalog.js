/* Cầu nối với data.js. scripts/update.mjs ghi data.js bằng tên trường ngắn (t, ps, eps...);
   file này đổi chúng sang tên dễ đọc. Nếu định dạng data.js đổi, chỉ cần sửa file này. */

import { REMOTE_DATA_URL, SEASON_NAMES } from '../config.js';
import { loadPeople } from './people.js';
import { languageKind } from './shows.js';
import { applyQuickEdits, loadQuickEdits } from './quick-edits.js';

const DUB_PATTERN = /lồng/i;

/** Bản trên GitHub Pages đổi địa chỉ mỗi phút. Bản trên host giữ địa chỉ cố định để trình duyệt dùng lại khi file chưa đổi. */
const DATA_REFRESH_MS = 60_000;

/** Cột ngon_ngu trong Sheet đôi khi chứa ngày giờ do nhập lệch cột; khi đó coi như Vietsub. */
const languageOf = (value) => (/\d{4}-\d{1,2}-\d{1,2}/.test(value) ? 'Vietsub' : value);

/** Link trỏ tới đúng một video đã đăng. Link FPT Play, Netflix được tạo sẵn cả mùa nên không tính. */
const PUBLISHED_VIDEO = /youtube\.com\/watch|youtu\.be\/|crunchyroll\.com\/watch\//i;

const lastPublishedEpisode = (links) => Math.max(0, ...Object.entries(links ?? {})
  .filter(([, url]) => PUBLISHED_VIDEO.test(url))
  .map(([episode]) => Number(episode)));

function normalizePlatform(raw) {
  return {
    name: raw.n,
    url: raw.u,
    language: languageOf(raw.lang),
    hasDub: Boolean(raw.dub),
    isFree: Boolean(raw.free),
    firstAiredAt: raw.first,
    episodeLinks: raw.e ?? {},
    lastPublishedEpisode: lastPublishedEpisode(raw.e),
    episodeOffset: raw.o ?? 0,
    milestones: raw.m ?? {},
    credits: {
      translators: raw.cr?.dg ?? [],
      dubbers: raw.cr?.lt ?? [],
      voices: (raw.cr?.vo ?? []).map(([character, person]) => ({ character, person })),
    },
  };
}

export function normalizeShow(raw, index) {
  const sources = raw.ps ?? [{ n: raw.p.n, u: raw.p.u, lang: raw.lang, e: raw.e, first: raw.first, m: raw.m }];
  const allPlatforms = sources.map(normalizePlatform);

  // Nhóm phụ đề của dòng đầu tiên là nhóm chính, hiện trên thẻ phim; nhóm còn lại chỉ có ở trang phim.
  const isEngsub = (platform) => languageKind(platform.language) === 'en';
  const primaryIsEngsub = isEngsub(allPlatforms[0]);
  const platforms = allPlatforms.filter((platform) => isEngsub(platform) === primaryIsEngsub);
  const otherPlatforms = allPlatforms.filter((platform) => isEngsub(platform) !== primaryIsEngsub);

  const languagesOf = (list) => [...new Set(list.flatMap((platform) => [
    platform.language,
    ...(platform.hasDub && !DUB_PATTERN.test(platform.language) ? ['Lồng tiếng'] : []),
  ]))];

  return {
    id: raw.id || index + 1,
    season: raw.s,
    title: raw.t,
    altTitle: raw.alt,
    englishTitle: raw.en ?? '',
    aliases: raw.ak ?? [],
    shortTitle: raw.sn || '',
    searchText: [raw.t, raw.en, raw.alt, ...(raw.ak ?? [])].filter(Boolean).join(' '),
    firstAiredAt: platforms[0].firstAiredAt || raw.first,
    episodes: raw.eps,
    episodesUnknown: Boolean(raw.eu),
    popularity: raw.v,
    genres: raw.g,
    format: raw.f,
    synopsis: raw.d ?? '',
    synopsisPending: Boolean(raw.md),
    poster: raw.img ?? '',
    series: (raw.sr ?? []).map(({ id, t, img, f, y }) => ({ id, title: t, poster: img ?? '', format: f, year: y })),
    malUrl: raw.mal ?? '',
    websiteUrl: raw.web ?? '',
    xUrl: raw.x ?? '',
    trailer: raw.tr ?? null,
    // Nhân vật và seiyuu lấy từ AniList, nằm riêng ở du-lieu/nhan-vat-<mùa>.json và chỉ tải khi mở tab.
    cast: normalizeCast(raw.ch),
    hasCast: Boolean(raw.hc || raw.ch?.length),
    castPending: Boolean(raw.hc && !raw.ch),
    nsfw: Boolean(raw.nsfw),
    unavailable: Boolean(raw.gone),
    platformNames: allPlatforms.map((platform) => platform.name),
    freePlatformNames: raw.gone ? [] : allPlatforms.filter((platform) => platform.isFree).map((platform) => platform.name),
    isFree: !raw.gone && allPlatforms.some((platform) => platform.isFree),
    platforms,
    otherPlatforms,
    languages: languagesOf(platforms),
    filterLanguages: languagesOf(allPlatforms),
  };
}

export function normalizeCast(list) {
  return (list ?? []).map(({ c, n, r, img, va }) => ({
    id: c, name: n, isMain: r === 'M', image: img ?? '',
    voice: va ? { id: va.id, name: va.n, nativeName: va.j ?? '', image: va.img ?? '' } : null,
  }));
}

function normalizeSeason(raw) {
  const [family, year] = raw.k.split('-');
  return {
    key: raw.k,
    family,
    name: SEASON_NAMES[family] ? `Anime Mùa ${SEASON_NAMES[family]} ${year}` : raw.n,
    range: raw.r,
  };
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
}

/** Trên website lấy data.js từ GitHub Pages; chạy thử trên máy hoặc khi lỗi thì dùng file cạnh index.html. */
async function loadDataFile() {
  const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (REMOTE_DATA_URL && !isLocal) {
    try {
      await loadScript(`${REMOTE_DATA_URL}?v=${Math.floor(Date.now() / DATA_REFRESH_MS)}`);
      return;
    } catch {
      console.warn('Không tải được data.js từ GitHub Pages, dùng bản trên host.');
    }
  }
  await loadScript('/data.js');
}

/** Tải data.js rồi đọc SEASONS và SHOWS do file đó tạo ra. */
export async function loadCatalog() {
  const people = loadPeople(); // tải song song với data.js
  const quickEdits = loadQuickEdits(); // chỉnh sửa từ app quản trị, chưa kịp vào data.js
  await loadDataFile();
  /* global SEASONS, SHOWS, DATA_TIME */
  if (typeof SEASONS === 'undefined' || typeof SHOWS === 'undefined') {
    throw new Error('data.js chưa tải được');
  }
  const shows = applyQuickEdits(SHOWS, await quickEdits, typeof DATA_TIME === 'number' ? DATA_TIME : 0);
  return { ...normalizeCatalog(SEASONS, shows), people: await people };
}

/** Dùng chung cho website và scripts/build.mjs. */
export const normalizeCatalog = (seasons, shows) => ({
  seasons: seasons.map(normalizeSeason),
  shows: shows.map(normalizeShow),
});

/** Mùa hiện tại nếu có phim, nếu không thì mùa gần nhất có phim. */
export function defaultSeason({ seasons, shows }, now) {
  const date = new Date(now);
  const families = ['winter', 'spring', 'summer', 'fall'];
  const currentKey = `${families[Math.floor(date.getUTCMonth() / 3)]}-${date.getUTCFullYear()}`;
  const hasShows = (season) => shows.some((show) => show.season === season.key);

  return seasons.find((season) => season.key === currentKey && hasShows(season))
    ?? seasons.filter(hasShows).at(-1)
    ?? seasons.at(-1);
}

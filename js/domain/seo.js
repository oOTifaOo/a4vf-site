/* Tiêu đề, mô tả và dữ liệu có cấu trúc của từng trang. Không đụng tới DOM. */

import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, WEEKDAYS } from '../config.js';
import { PATHS, platformHeading, platformPath, platformReleaseText, seasonPath, showPath } from '../lib/paths.js';
import { truncateWords } from '../lib/text.js';
import { formatTime, weekdayOf } from '../lib/time.js';
import { airingOf, englishName, languageKind } from './shows.js';
import { isIndexableShow } from './indexing.js';
import { personPath, showCredits } from './people.js';

const MAX_DESCRIPTION = 155;
const withBrand = (title) => `${title} | ${SITE_NAME}`;
const absolute = (path) => `${SITE_URL}${path}`;

export const homeSeo = () => ({
  // Từ khoá chính đứng đầu. Không kèm tên web vì Google đã hiện tên web phía trên tiêu đề.
  title: 'Anime Vietsub bản quyền: lịch chiếu hôm nay, xem ở đâu',
  description: SITE_DESCRIPTION,
  path: PATHS.home,
});

export const searchSeo = () => ({
  title: withBrand('Tìm anime Vietsub bản quyền'),
  description: 'Tìm anime theo tên tiếng Việt, tiếng Anh hoặc Romaji và xem nền tảng đang chiếu bản quyền tại Việt Nam.',
  path: PATHS.search,
});

export const mineSeo = () => ({
  title: withBrand('Phim của tôi'),
  description: SITE_DESCRIPTION,
  path: PATHS.mine,
  noindex: true,
});

export const notFoundSeo = (path) => ({
  title: withBrand('Không tìm thấy anime'),
  description: SITE_DESCRIPTION,
  path,
  noindex: true,
});

/** Danh sách do người dùng tạo: mỗi link một nội dung khác nhau nên không đưa cho Google. */
export const shareListSeo = (title) => ({
  title: withBrand(title || 'Danh sách anime'),
  description: title ? `${title}: danh sách anime Vietsub bản quyền tạo trên ${SITE_NAME}.` : 'Tạo danh sách anime từ kết quả tìm kiếm rồi chia sẻ bằng một đường link.',
  path: PATHS.list,
  noindex: true,
});

export const tierListSeo = () => ({
  title: withBrand('Tạo tier list anime theo mùa'),
  description: 'Tự xếp hạng anime trong mùa theo các hạng S, A, B, C, D rồi tải ảnh tier list về hoặc chia sẻ với bạn bè.',
  path: PATHS.tierList,
});

export const aboutSeo = () => ({
  title: withBrand('Giới thiệu nhóm dịch anime 20 năm kinh nghiệm'),
  description: 'A4VFamily là nhóm dịch anime Nhật - Việt với 20 năm kinh nghiệm và gần 1000 dự án, cung cấp dịch thuật, lồng tiếng và marketing cho anime bản quyền.',
  path: PATHS.about,
  lang: 'vi',
  alternates: { vi: PATHS.about, en: PATHS.aboutEn },
  jsonLd: [{
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    url: absolute(PATHS.about),
    name: `Giới thiệu ${SITE_NAME}`,
    inLanguage: 'vi',
    mainEntity: {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      foundingDate: '2006',
      email: 'a4vtranslation@gmail.com',
      knowsLanguage: ['vi', 'ja', 'en', 'zh'],
    },
  }],
});

export const aboutSiteSeo = () => ({
  title: withBrand('Về website lịch chiếu anime bản quyền'),
  description: 'Website tổng hợp lịch chiếu và link xem anime bản quyền tại Việt Nam, miễn phí và không chèn quảng cáo. Cách xem phim và nguyên tắc hoạt động.',
  path: PATHS.aboutSite,
  jsonLd: [{
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    url: absolute(PATHS.aboutSite),
    name: `Về website ${SITE_NAME}`,
    inLanguage: 'vi',
    mainEntity: { '@id': `${SITE_URL}/#website` },
  }],
});

export const aboutEnSeo = () => ({
  title: withBrand('About us: anime translation team with 20 years of experience'),
  description: 'A4VFamily translates anime from Japanese into Vietnamese, with 20 years of experience and nearly 1,000 projects in translation, dubbing and marketing for licensed anime.',
  path: PATHS.aboutEn,
  lang: 'en',
  alternates: { vi: PATHS.about, en: PATHS.aboutEn },
  jsonLd: [{
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    url: absolute(PATHS.aboutEn),
    name: `About ${SITE_NAME}`,
    inLanguage: 'en',
    mainEntity: {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      foundingDate: '2006',
      email: 'a4vtranslation@gmail.com',
      knowsLanguage: ['vi', 'ja', 'en', 'zh'],
    },
  }],
});

/** Người có ít phim là trang mỏng: hiện cho người xem nhưng chưa đưa lên Google. */
const MIN_INDEXED_WORKS = 3;

export function personSeo(person, shows) {
  const role = { studio: 'Studio lồng tiếng', 'dien-vien': 'Diễn viên lồng tiếng' }[person.role] ?? 'Dịch giả';
  return {
    title: withBrand(`${person.name}: ${role.toLowerCase()} anime bản quyền`),
    description: truncateWords(
      `${role} ${person.name}${person.group ? ` (${person.group})` : ''} đã tham gia ${shows.length} anime bản quyền tại Việt Nam. Xem danh sách phim, giờ chiếu và nơi xem.`,
      MAX_DESCRIPTION,
    ),
    path: `/nhan-su/${person.id}`,
    noindex: shows.length < MIN_INDEXED_WORKS,
    jsonLd: [{
      '@context': 'https://schema.org',
      '@type': person.role === 'studio' ? 'Organization' : 'Person',
      name: person.name,
      url: absolute(`/nhan-su/${person.id}`),
      ...(person.link ? { sameAs: [person.link] } : {}),
    }, ...itemListJsonLd(`Anime của ${person.name}`, shows)],
  };
}

/** Danh sách trang phim cho công cụ tìm kiếm hiểu quan hệ giữa trang danh sách và trang phim. */
const itemListJsonLd = (name, shows) => [{
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name,
  numberOfItems: shows.length,
  itemListElement: shows.map((show, index) => ({
    '@type': 'ListItem', position: index + 1, url: absolute(showPath(show.id, show.title)), name: show.title,
  })),
}];

export function platformSeo(platform, shows) {
  const name = platformHeading(platform);
  return {
    title: withBrand(`${name}: danh sách và lịch chiếu`),
    description: truncateWords(
      `${shows.length} anime ${platformReleaseText(platform)} trên ${platform.label} (${platform.note}), kèm giờ chiếu và link xem từng phim.`,
      MAX_DESCRIPTION,
    ),
    path: platformPath(platform.slug),
    jsonLd: itemListJsonLd(name, shows),
  };
}

export function seasonSeo(season, count, shows = []) {
  return {
    title: withBrand(`${season.name}: lịch chiếu Vietsub bản quyền`),
    description: truncateWords(
      `Danh sách ${count} bộ ${season.name} (${season.range}): giờ chiếu, số tập và nền tảng xem bản quyền tại Việt Nam.`,
      MAX_DESCRIPTION,
    ),
    path: seasonPath(season.key),
    jsonLd: shows.length ? itemListJsonLd(season.name, shows) : null,
  };
}

const vietnameseLabel = (show) =>
  (show.platforms.some((platform) => languageKind(platform.language) === 'vi') ? 'Vietsub'
    : show.platforms.some(({ language }) => /lồng tiếng/i.test(language)) ? 'Lồng tiếng' : 'Engsub');

/**
 * Câu mô tả dựng từ dữ liệu của chính site: bản Việt của từng phim, nền tảng và giờ chiếu.
 * Đây là phần riêng của A4VFamily, khác với tóm tắt tiếng Anh lấy từ AniList.
 */
export function showFacts(show, season, now) {
  const names = [...new Set(show.platforms.map((platform) => platform.name))].join(', ');
  const count = show.episodesUnknown ? '' : ` ${show.episodes} tập`;
  const seasonText = season ? `, thuộc ${season.name}` : '';
  const english = englishName(show);
  const facts = [`${show.title}${english ? ` (${english})` : ''} là anime ${show.format}${count}${seasonText}.`];
  facts.push(`Tại Việt Nam, phim có ${vietnameseLabel(show)} trên ${names}.`);
  const airing = airingOf(show, now);
  if (airing.next && show.format !== 'Movie') {
    facts.push(`Tập mới chiếu ${WEEKDAYS[weekdayOf(airing.next)]} hằng tuần lúc ${formatTime(airing.next)} giờ Việt Nam.`);
  }
  return facts.join(' ');
}

function showJsonLd(show, season, path, people) {
  const { translator } = showCredits(show, people);
  const isMovie = show.format === 'Movie';
  const breadcrumb = [
    { name: 'Lịch chiếu', path: PATHS.home },
    ...(season ? [{ name: season.name, path: seasonPath(season.key) }] : []),
    { name: show.title, path },
  ];
  return [
    {
      '@context': 'https://schema.org',
      '@type': isMovie ? 'Movie' : 'TVSeries',
      name: show.title,
      alternateName: [...new Set([show.shortTitle, show.altTitle, show.englishTitle, ...show.aliases].filter(Boolean))],
      url: absolute(path),
      ...(show.poster ? { image: show.poster } : {}),
      ...(show.synopsis ? { description: truncateWords(show.synopsis, 500) } : {}),
      genre: show.genres,
      ...(isMovie || show.episodesUnknown ? {} : { numberOfEpisodes: show.episodes }),
      [isMovie ? 'datePublished' : 'startDate']: show.firstAiredAt.slice(0, 10),
      sameAs: [show.malUrl, show.websiteUrl].filter(Boolean),
      ...(translator ? { translator: { '@type': 'Person', name: translator.name, url: absolute(personPath(translator.id)) } } : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumb.map((item, index) => ({
        '@type': 'ListItem', position: index + 1, name: item.name, item: absolute(item.path),
      })),
    },
  ];
}

export function showSeo(show, season, now = Date.now(), people = new Map()) {
  const path = showPath(show.id, show.title);
  return {
    title: withBrand(`${show.shortTitle || show.title} ${vietnameseLabel(show)}: lịch chiếu và nơi xem`),
    description: truncateWords(showFacts(show, season, now), MAX_DESCRIPTION),
    path,
    image: show.poster,
    type: 'video.tv_show',
    noindex: !isIndexableShow(show, now),
    jsonLd: showJsonLd(show, season, path, people),
  };
}

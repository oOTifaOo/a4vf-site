/* English version of the About page (/en/about). Logos and posters are shared with the Vietnamese page. */

import { ABOUT_PAGE } from './about.js';

const ENGLISH_TITLES = {
  'Thất Nghiệp Chuyển Sinh (Mushoku Tensei)': 'Mushoku Tensei: Jobless Reincarnation',
  'Quốc Bảo (Kokuho)': 'Kokuho',
  '5cm trên giây': '5 Centimeters per Second',
};
const SEASONS_NOTE = /^Mùa (\d+)-(\d+)$/;

const translateWork = (work) => ({
  ...work,
  title: ENGLISH_TITLES[work.title] ?? work.title,
  ...(work.note ? { note: work.note.replace(SEASONS_NOTE, 'Seasons $1-$2') } : {}),
});

export const ABOUT_PAGE_EN = {
  lang: 'en',
  labels: {
    greeting: 'Hello, we are',
    seeWorks: 'See our work',
    contactUs: 'Work with us',
    logoAlt: 'A4V logo and the team mascot',
    journey: '20 years in anime',
    services: 'What we do',
    reasons: 'Why A4VFamily',
    partners: 'Selected partners',
    partnerLogo: 'Logo of',
    works: 'Selected projects',
    worksNote: 'A selection from the nearly 1,000 series and films the team has worked on.',
    series: 'Series',
    movies: 'Films',
    poster: 'Poster for',
    schedule: 'About the schedule on a4vf.net',
    scheduleIntro: 'collects the release schedules of licensed anime in Vietnam. The site does not host or upload any video.',
    scheduleTime: 'Times are in Vietnam time (UTC+7) and listed separately for each platform.',
    seeSchedule: 'See the schedule',
    contactTitle: 'Bringing anime closer to Vietnamese audiences',
    contactText: 'Need anime, manga or game translation? Get in touch with the team.',
    nightAlt: 'Anime-style painting of a city street at night',
    languageNav: 'Choose language',
  },
  tagline: 'Licensed anime translation team',
  intro: 'A4VFamily translates anime from Japanese into Vietnamese. With 20 years of experience and nearly 1,000 completed projects, the team works with licensed anime distributors in Vietnam and abroad.',
  stats: [
    { value: '20', label: 'years of experience' },
    { value: '~1,000', label: 'completed projects' },
    { value: '6', label: 'key partners' },
    { value: '24h', label: 'turnaround for rush projects' },
  ],
  journey: [
    { year: '2006', title: 'It started as a passion', text: 'The team began translating anime from Japanese and English into Vietnamese, and Vietnamese fans soon knew it for its quality and its deep knowledge of anime.' },
    { year: '2016', title: 'Becoming a company', text: 'A4VFamily began operating as a company, opening the way to partnerships in Vietnam and abroad.' },
    { year: '2026', title: 'Championing licensed anime', text: 'With nearly 1,000 projects completed, the team keeps helping Vietnamese viewers find official anime through its website, Facebook page and news channel.' },
  ],
  services: [
    { kana: '翻訳', icon: 'translate', title: 'Translation', text: 'Translation from Japanese and English into Vietnamese, covering anime, manga, games and light novels. Japanese-to-English translation is also available.', tags: ['Anime', 'Manga', 'Game', 'Light Novel'] },
    { kana: '吹替', icon: 'mic', title: 'Dubbing', text: 'We work with established dubbing studios in Vietnam to bring anime characters to life in Vietnamese.' },
    { kana: '宣伝', icon: 'campaign', title: 'Marketing', text: 'We run Facebook pages, Instagram accounts and YouTube channels, and create content that brings licensed anime to the right Vietnamese audience.', tags: ['Facebook', 'Instagram'] },
  ],
  reasons: [
    { title: 'Professional translators', text: 'We know anime well, so the spirit and nuance of each work reach the audience intact.' },
    { title: 'Large volume, fast turnaround', text: 'We handle large workloads and tight deadlines, within 24 hours when needed.' },
    { title: 'Experienced with OTT platforms', text: 'We meet the format requirements of domestic and international clients and are experienced in handling licensed materials.' },
    { title: 'Supporting licensed anime', text: 'Beyond translation, we actively promote our partners’ licensed anime.' },
  ],
  partners: ABOUT_PAGE.partners,
  series: ABOUT_PAGE.series.map(translateWork),
  movies: ABOUT_PAGE.movies.map(translateWork),
  sources: [
    { title: 'Platforms, watch links and Vietnam air times:', text: 'checked by the team on the official channels and apps.' },
    { title: 'Original titles, genres, posters and episode counts:', text: 'from AniList.' },
    { title: 'Synopses:', text: 'written in Vietnamese when available; titles without a Vietnamese release show the English synopsis from AniList.' },
  ],
  contact: ABOUT_PAGE.contact,
};

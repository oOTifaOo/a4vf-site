/* Trang phim: chia sẻ, đếm ngược, xem theo từng nền tảng, trailer và tổng quan. */

import {
  chip, emptyState, externalLink, followButton, icon, isExternalUrl, languageChip, poster, statusBadge,
} from '../components/common.js';
import { notFoundPage } from '../components/not-found.js';
import {
  createVideoFrame, dailymotionEmbedUrl, youtubeEmbedUrl, youtubeThumbnail, youtubeVideoId,
} from '../components/video.js';
import { addLatestEpisodes } from '../domain/latest-episodes.js';
import { clearProgress, progressOf, recordEpisode, setProgress } from '../domain/progress.js';
import { airingOf, englishName, episodeNumber, languageKind } from '../domain/shows.js';
import { loadCast } from '../domain/archive.js';
import { personPath, showCredits, vietnameseVoices } from '../domain/people.js';
import { showFacts } from '../domain/seo.js';
import { html, mount } from '../lib/html.js';
import { hasVietnameseRelease, PATHS, seasonPath, showPath } from '../lib/paths.js';
import { formatDateTime, padNumber, toIso } from '../lib/time.js';
import { notify } from '../ui/feedback.js';
import { reportButton } from '../ui/report.js';

const YOUTUBE_URL = /youtube\.com|youtu\.be/i;

const COUNTDOWN_UNITS = ['Ngày', 'Giờ', 'Phút', 'Giây'];

const X_LOGO_PATH = 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z';

/** Material Symbols không có logo thương hiệu nên X dùng SVG, MyAnimeList dùng chữ MAL. */
const xLogo = html`<svg class="btn-icon__logo" viewBox="0 0 24 24" aria-hidden="true"><path d="${X_LOGO_PATH}"/></svg>`;

const externalAction = (url, label, content) => (isExternalUrl(url) ? html`
  <a class="btn btn-icon" href="${url}" target="_blank" rel="noopener"
    aria-label="${label}" data-bs-title="${label}">${content}</a>` : '');

function breadcrumb(show, season) {
  return html`
    <nav class="breadcrumb-trail" aria-label="Vị trí trang">
      <a href="${PATHS.home}">Lịch chiếu</a>
      ${season ? html`<span aria-hidden="true">/</span><a href="${seasonPath(season.key)}">${season.name}</a>` : ''}
      <span aria-hidden="true">/</span><span aria-current="page">${show.title}</span>
    </nav>`;
}

const hasVietnameseMarks = (text) => /[ăâđêôơưạảãáàậấầặắằệếềịọộốồợớờụứừựỳýỵ]/i.test(text);

function synopsisBlock(show) {
  if (!show.synopsis) return '';
  // Tóm tắt lấy nguyên từ AniList là tiếng Anh, khai báo đúng ngôn ngữ cho trình đọc màn hình và công cụ tìm kiếm.
  return hasVietnameseMarks(show.synopsis)
    ? html`<p class="synopsis">${show.synopsis}</p>`
    : html`<p class="synopsis" lang="en">${show.synopsis}</p>`;
}

const RELATED_LIMIT = 8;

/** Phim cùng mùa phổ biến nhất: giúp người xem và công cụ tìm kiếm đi tiếp sang phim khác. */
function relatedShows(show, season, shows) {
  const related = shows
    .filter((item) => item.season === show.season && item.id !== show.id
      && hasVietnameseRelease(item.filterLanguages, item.nsfw))
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, RELATED_LIMIT);
  if (!related.length) return '';
  return html`
    <section class="related-shows" aria-labelledby="related-title">
      <h2 id="related-title">Cùng ${season.name}</h2>
      <ul class="list-unstyled">
        ${related.map((item) => html`<li><a href="${showPath(item.id, item.title)}">${item.title}</a></li>`)}
      </ul>
    </section>`;
}

/** Các phần khác của cùng một bộ, gồm movie, OVA và ngoại truyện. */
function seriesSection(show) {
  if (show.series.length < 2) return '';
  return html`
    <section class="series-list" aria-labelledby="series-title">
      <h2 id="series-title">Các phần khác</h2>
      <ul class="list-unstyled">
        ${show.series.map((item) => html`
          <li>
            <a class="series-item" href="${showPath(item.id, item.title)}" ${item.id === show.id ? html`aria-current="page"` : ''}>
              ${poster(item, 'poster--fill')}
              <span class="series-item__title">${item.title}</span>
              <span class="series-item__meta">${item.format} · ${item.year}</span>
            </a>
          </li>`)}
      </ul>
    </section>`;
}

function actions(show) {
  return html`
    <div class="detail-actions">
      ${followButton(show, 'btn btn-icon btn-icon--star')}
      ${externalAction(show.websiteUrl, 'Trang chủ', icon('home'))}
      ${externalAction(show.xUrl, 'X (Twitter)', xLogo)}
      ${externalAction(show.malUrl, 'MyAnimeList', html`<span class="btn-icon__text">MAL</span>`)}
      ${reportButton(show)}
    </div>`;
}

const SUBTITLE_GROUPS = {
  vi: { label: 'Vietsub', icon: 'closed_caption' },
  dub: { label: 'Lồng Tiếng', icon: 'record_voice_over' },
  en: { label: 'Engsub', icon: 'language' },
};

/** Mỗi loại bản dịch là một nhóm nền tảng; loại của nền tảng chính đứng trước. */
function subtitleGroups(show) {
  const byKind = new Map();
  for (const platform of [...show.platforms, ...show.otherPlatforms]) {
    const kind = languageKind(platform.language);
    byKind.set(kind, [...(byKind.get(kind) ?? []), platform]);
  }
  return [...byKind].map(([kind, platforms]) => ({ kind, platforms, ...SUBTITLE_GROUPS[kind] }));
}

function subtitleTabs(groups, active) {
  if (groups.length < 2) return '';
  return html`
    <div class="subtitle-tabs" role="group" aria-label="Bản dịch">
      ${groups.map((group, index) => html`
        <button class="subtitle-tab" type="button" data-group="${index}" aria-pressed="${index === active}">
          ${icon(group.icon)}${group.label}
        </button>`)}
    </div>`;
}

function platformTabs(platforms, selected) {
  if (platforms.length < 2) {
    return html`<h2 id="watch-title">${icon('live_tv')}${platforms[0].name}${platforms[0].isFree ? ' · Free' : ''}</h2>`;
  }
  return html`
    <h2 class="visually-hidden" id="watch-title">Xem</h2>
    <div class="platform-tabs" role="group" aria-labelledby="watch-title">
      ${platforms.map((platform, index) => html`
        <button class="btn btn-sm platform-tab" type="button" data-platform="${index}"
          aria-pressed="${index === selected}">${platform.name}${platform.isFree ? ' · Free' : ''}</button>`)}
    </div>`;
}

const episodeVideo = (platform, episode) => youtubeVideoId(platform.episodeLinks[episode]);

/** Tập mới nhất đã chiếu có video YouTube riêng, để mở sẵn trong khung phát. */
function latestPlayableEpisode(platform, airing) {
  for (let episode = airing.aired; episode > 0; episode -= 1) {
    if (episodeVideo(platform, episode)) return episode;
  }
  return null;
}

/** Tập mở sẵn: tập kế tiếp của người đang xem dở, không thì tập mới nhất. */
function startingEpisode(platform, airing, watched) {
  for (let episode = watched + 1; watched && episode <= airing.aired; episode += 1) {
    if (episodeVideo(platform, episode)) return episode;
  }
  return latestPlayableEpisode(platform, airing);
}

const episodeLabel = (platform, episode) => padNumber(episodeNumber(platform, episode));

function episodeButton(platform, airing, episode, selectedEpisode, watched) {
  const number = episodeLabel(platform, episode);
  const when = formatDateTime(airing.timeOf(episode));
  const watchedClass = episode <= watched ? 'episode--watched' : '';

  if (episode > airing.aired) {
    return html`<li><button class="btn episode episode--upcoming" type="button" aria-disabled="true"
      aria-label="Tập ${number}, chiếu ${when}" data-bs-title="Chiếu ${when}">${number}</button></li>`;
  }

  if (episodeVideo(platform, episode)) {
    return html`<li><button class="btn episode ${watchedClass}" type="button" data-play-episode="${episode}" data-episode="${episode}"
      aria-pressed="${episode === selectedEpisode}" aria-label="Phát tập ${number}, đã chiếu ${when}"
      data-bs-title="${when}">${number}</button></li>`;
  }

  const url = platform.episodeLinks[episode] || platform.url;
  if (!isExternalUrl(url)) {
    return html`<li><button class="btn episode episode--upcoming" type="button" aria-disabled="true"
      aria-label="Tập ${number}, chưa có link xem" data-bs-title="Chưa có link xem">${number}</button></li>`;
  }

  // Tập mới chưa có video nhúng thì mở playlist YouTube để người xem không phải đợi cập nhật.
  const opensPlaylist = !platform.episodeLinks[episode] && YOUTUBE_URL.test(url);
  // Chỉ làm nổi bật tập mới khi tập đó có link riêng.
  const latest = episode === airing.aired && !selectedEpisode && Boolean(platform.episodeLinks[episode]);
  const label = opensPlaylist ? `Xem tập ${number} trong playlist YouTube, đã chiếu ${when}` : `Xem tập ${number}, đã chiếu ${when}`;
  return html`<li><a class="btn episode ${latest ? 'episode--latest' : ''} ${watchedClass}" ${externalLink(url)}
    data-episode="${episode}" data-watch-episode="${episode}" aria-label="${label}" data-bs-title="${opensPlaylist ? 'Mở playlist YouTube' : when}">${number}</a></li>`;
}

function playerFacade(platform, episode) {
  const number = episodeLabel(platform, episode);
  return html`
    <button class="video-frame__play" type="button" data-play-episode="${episode}" aria-label="Phát tập ${number}">
      <img src="${youtubeThumbnail(episodeVideo(platform, episode))}" alt="" loading="lazy" data-remove-on-error>
      <span class="video-frame__icon">${icon('play_arrow')}</span>
    </button>`;
}

function playerCaption(platform, airing, episode) {
  return html`
    <span>Tập ${episodeLabel(platform, episode)} · <time>${formatDateTime(airing.timeOf(episode))}</time></span>
    <a class="btn btn-icon" href="${platform.episodeLinks[episode]}" target="_blank" rel="noopener"
      data-watch-episode="${episode}" aria-label="Mở trên YouTube" data-bs-title="Mở trên YouTube">${icon('open_in_new')}</a>`;
}

function player(platform, airing, episode) {
  return html`
    <div class="player">
      <div class="video-frame" id="episode-player">${playerFacade(platform, episode)}</div>
      <div class="player__caption" id="player-caption">${playerCaption(platform, airing, episode)}</div>
      <p class="player__note">${icon('info')}<span>Phim được nhúng trực tiếp từ YouTube, mọi doanh thu từ quảng cáo đều thuộc về chủ kênh.</span></p>
    </div>`;
}

/** Tạm ẩn ô tự chỉnh tiến độ, đổi thành true để hiện lại. */
const SHOW_PROGRESS_PICKER = false;

/** Người xem tự chỉnh tiến độ. Chỉ có tập đã chiếu, cộng thêm tập đã lưu nếu lịch chiếu vừa đổi. */
function progressPicker(platform, airing, watched) {
  const last = Math.max(airing.aired, watched);
  if (!last) return '';
  const episodes = Array.from({ length: last }, (_, i) => i + 1);
  return html`
    <div class="watch-progress">
      <label for="watch-progress">Đang xem đến tập</label>
      <select class="form-select form-select-sm" id="watch-progress" data-watch-progress>
        <option value="0" ${watched ? '' : 'selected'}>Chưa xem</option>
        ${episodes.map((episode) => html`
          <option value="${episode}" ${episode === watched ? 'selected' : ''}>${episodeLabel(platform, episode)}</option>`)}
      </select>
    </div>`;
}

const personLinks = (list) => list.map((person, index) => html`${index ? ', ' : ''}<a href="${personPath(person.id)}">${person.name}</a>`);

function watchSection(show, platform, airing, { groups, group, selected, watched }) {
  const episodes = Array.from({ length: show.episodes }, (_, i) => i + 1);
  const playable = startingEpisode(platform, airing, watched);
  return html`
    <section aria-labelledby="watch-title">
      ${subtitleTabs(groups, group)}
      <header class="section-header">
        ${platformTabs(groups[group].platforms, selected)}
        <button class="btn btn-icon" type="button" data-bs-toggle="collapse" data-bs-target="#episode-schedule"
          aria-expanded="false" aria-controls="episode-schedule" aria-label="Lịch từng tập"
          data-bs-title="Lịch từng tập">${icon('calendar_month')}</button>
      </header>
      ${playable ? player(platform, airing, playable) : ''}
      <ol class="episode-grid list-unstyled">
        ${episodes.map((episode) => episodeButton(platform, airing, episode, playable, watched))}
      </ol>
      ${SHOW_PROGRESS_PICKER ? progressPicker(platform, airing, watched) : ''}
      <div class="collapse" id="episode-schedule">
        <div class="table-responsive">
          <table class="table table-sm align-middle mb-0">
            <caption class="visually-hidden">Lịch chiếu từng tập, giờ Việt Nam</caption>
            <thead><tr><th scope="col">Tập</th><th scope="col">Giờ chiếu</th><th scope="col"><span class="visually-hidden">Trạng thái</span></th></tr></thead>
            <tbody>
              ${episodes.map((episode) => html`
                <tr>
                  <th scope="row">${episodeLabel(platform, episode)}</th>
                  <td><time datetime="${toIso(airing.timeOf(episode))}">${formatDateTime(airing.timeOf(episode))}</time></td>
                  <td class="text-end">${episode <= airing.aired ? 'Đã chiếu' : 'Sắp chiếu'}</td>
                </tr>`)}
            </tbody>
          </table>
        </div>
      </div>
    </section>`;
}

const isValidTrailer = (trailer) =>
  /^[\w-]{3,40}$/.test(trailer?.id ?? '') && /^(youtube|dailymotion)$/.test(trailer?.s ?? '');

function trailerSection(show) {
  const { trailer } = show;
  if (!isValidTrailer(trailer)) return '';
  return html`
    <section aria-labelledby="trailer-title">
      <header class="section-header"><h2 id="trailer-title">${icon('smart_display')}Trailer</h2></header>
      <div class="video-frame video-frame--small">
        <button class="video-frame__play" type="button" data-trailer aria-label="Phát trailer ${show.title}">
          ${trailer.s === 'youtube' ? html`<img src="${youtubeThumbnail(trailer.id)}" alt="" loading="lazy" data-remove-on-error>` : ''}
          <span class="video-frame__icon">${icon('play_arrow')}</span>
        </button>
      </div>
    </section>`;
}

function playTrailer(button, { s: site, id }) {
  const src = site === 'dailymotion' ? dailymotionEmbedUrl(id) : youtubeEmbedUrl(id);
  button.replaceWith(createVideoFrame(src, 'Trailer'));
}

/** Icon thay cho tên trường; tên vẫn có trong tooltip và cho trình đọc màn hình. */
const fact = (iconName, label, value) => html`
  <div class="fact">
    <dt tabindex="0" data-bs-title="${label}">${icon(iconName)}<span class="visually-hidden">${label}</span></dt>
    <dd>${value}</dd>
  </div>`;

const initials = (name) => name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

/** Ảnh tròn; chưa có ảnh hoặc ảnh lỗi thì hiện chữ cái đầu. */
const avatar = (name, image) => html`
  <span class="cast-avatar" aria-hidden="true">
    <span class="cast-avatar__initials">${initials(name)}</span>
    ${image ? html`<img src="${image}" alt="" loading="lazy" data-remove-on-error>` : ''}
  </span>`;

function castCard(character, voices, lang) {
  const voiceBlock = lang === 'ja'
    ? (character.voice ? html`
        <div class="cast-card__voice">
          <span class="cast-card__name">${character.voice.name}</span>
          <span class="cast-card__note" lang="ja">${character.voice.nativeName}</span>
        </div>
        ${avatar(character.voice.name, character.voice.image)}` : html`<span class="cast-card__note">Chưa có thông tin</span>`)
    : (voices.length ? html`
        <div class="cast-card__voice">
          <span class="cast-card__name">${personLinks(voices)}</span>
          <span class="cast-card__note">Lồng tiếng Việt</span>
        </div>
        ${avatar(voices[0].name, voices[0].image)}` : html`<span class="cast-card__note">Chưa có thông tin</span>`);
  return html`
    <li class="cast-card">
      ${avatar(character.name, character.image)}
      <div class="cast-card__character">
        <span class="cast-card__name">${character.name}</span>
        <span class="cast-card__note">${character.isMain ? 'Vai chính' : 'Vai phụ'}</span>
      </div>
      ${voiceBlock}
    </li>`;
}

/** Nền tảng (kèm loại bản dịch) mà người này được ghi công, để biết họ dịch hay lồng tiếng bản nào. */
function creditedPlatforms(show, person, key) {
  return [...show.platforms, ...show.otherPlatforms]
    .filter((platform) => platform.credits[key].includes(person.id))
    .map((platform) => `${platform.name} · ${platform.language}`);
}

/** Thẻ người: ảnh đại diện, tên và một dòng ghi chú; bấm vào sang trang riêng. */
const personCard = (person, note) => html`
  <li>
    <a class="person-card" href="${personPath(person.id)}">
      ${avatar(person.name, person.image)}
      <span class="person-card__body">
        <span class="cast-card__name">${person.name}</span>
        <span class="cast-card__note">${note}</span>
      </span>
    </a>
  </li>`;

/** Có nhân vật từ AniList, dịch giả hoặc thông tin lồng tiếng Việt thì mới có tab Thông tin chi tiết. */
function castInfo(show, people) {
  const voices = vietnameseVoices(show, people);
  const credits = showCredits(show, people);
  const hasVietnameseDub = voices.size > 0 || credits.dubbers.length > 0;
  return {
    voices, credits, hasVietnameseDub,
    available: show.hasCast || Boolean(credits.translator) || hasVietnameseDub,
  };
}

/** Dịch giả luôn hiện ở đầu; phần lồng tiếng mặc định tiếng Nhật, có tiếng Việt khi phim có bản lồng tiếng Việt. */
function castPanel(show, info, lang) {
  const { voices, credits, hasVietnameseDub } = info;
  const hasVoices = show.hasCast || hasVietnameseDub;
  const active = lang === 'vi' && hasVietnameseDub ? 'vi' : (show.hasCast ? 'ja' : 'vi');
  const tabs = [
    ...(show.hasCast ? [{ key: 'ja', label: 'Tiếng Nhật' }] : []),
    ...(hasVietnameseDub ? [{ key: 'vi', label: 'Tiếng Việt' }] : []),
  ];
  // Tiếng Việt: nhân vật đã có diễn viên Việt lên trước.
  const characters = active === 'vi'
    ? [...show.cast].sort((a, b) => Number(voices.has(b.id)) - Number(voices.has(a.id)))
    : show.cast;
  return html`
    ${credits.translator ? html`
      <h3 class="detail-subheading">${icon('subtitles')}Dịch giả</h3>
      <ul class="person-grid list-unstyled">
        ${personCard(credits.translator, creditedPlatforms(show, credits.translator, 'translators')
          .filter((name) => !/lồng/i.test(name)).join(', '))}
      </ul>` : ''}
    ${hasVoices ? html`
      <h3 class="detail-subheading">${icon('record_voice_over')}Lồng tiếng</h3>
      ${tabs.length > 1 ? html`
        <div class="platform-tabs cast-lang" role="group" aria-label="Ngôn ngữ lồng tiếng">
          ${tabs.map((tab) => html`
            <button class="btn btn-sm platform-tab" type="button" data-cast-lang="${tab.key}" aria-pressed="${tab.key === active}">${tab.label}</button>`)}
        </div>` : ''}
      ${active === 'vi' ? html`
        ${credits.dubbers.length ? html`
          <ul class="person-grid list-unstyled">
            ${credits.dubbers.map((person) => personCard(person, `Studio lồng tiếng · ${creditedPlatforms(show, person, 'dubbers').map((name) => name.split(' · ')[0]).join(', ')}`))}
          </ul>` : ''}
        ${voices.size ? '' : html`<p class="cast-empty">${icon('info')}Chưa có danh sách diễn viên lồng tiếng Việt cho phim này.</p>`}` : ''}
      ${show.castPending && (active === 'ja' || voices.size) ? html`<p class="cast-empty" role="status">${icon('hourglass_top')}Đang tải danh sách nhân vật…</p>` : ''}
      ${!show.castPending && (active === 'ja' || voices.size) ? html`
        <ul class="cast-grid list-unstyled">
          ${characters.map((character) => castCard(character, voices.get(character.id) ?? [], active))}
        </ul>
        ${active === 'ja' ? html`<p class="cast-source">Nguồn nhân vật và diễn viên lồng tiếng Nhật: AniList.</p>` : ''}` : ''}` : ''}`;
}

function overviewFacts(show, season, translator = null) {
  const platformNames = [...new Set(show.platforms.map((platform) => platform.name))].join(', ');
  const english = englishName(show);
  return html`
      <dl class="fact-list">
        ${english ? fact('language', 'Tên tiếng Anh', english) : ''}
        ${fact('translate', 'Tên Romaji', show.altTitle)}
        ${show.aliases.length ? fact('translate', 'Tên gọi khác', show.aliases.join(', ')) : ''}
        ${fact('format_list_numbered', 'Số tập', show.episodes)}
        ${fact('date_range', 'Mùa chiếu', season ? html`<a href="${seasonPath(season.key)}">${season.name}</a>` : '')}
        ${fact('verified', 'Bản quyền', platformNames)}
        ${translator ? fact('subtitles', 'Dịch giả', html`<a href="${personPath(translator.id)}">${translator.name}</a>`) : ''}
        ${fact('local_fire_department', 'Độ phổ biến', show.popularity.toLocaleString('vi-VN'))}
      </dl>
      <ul class="chip-list">
        ${show.languages.map(languageChip)}
        ${chip(show.format)}
        ${show.genres.map(chip)}
      </ul>`;
}

/** Tổng quan mở sẵn; tab lồng tiếng chỉ dựng khi người xem bấm vào, để không chiếm chỗ của phần xem phim. */
function infoSection(show, season, people, { panel, castLang }) {
  const info = castInfo(show, people);
  if (!info.available) {
    return html`
      <section aria-labelledby="overview-title">
        <header class="section-header"><h2 id="overview-title">${icon('info')}Tổng quan</h2></header>
        ${overviewFacts(show, season, info.credits.translator)}
      </section>`;
  }
  const active = panel === 'cast' ? 'cast' : 'overview';
  const tabs = [
    { key: 'overview', icon: 'info', label: 'Tổng quan' },
    { key: 'cast', icon: 'badge', label: 'Thông tin chi tiết' },
  ];
  return html`
    <section aria-labelledby="info-title">
      <h2 class="visually-hidden" id="info-title">Thông tin phim</h2>
      <div class="subtitle-tabs info-tabs" role="group" aria-labelledby="info-title">
        ${tabs.map((tab) => html`
          <button class="subtitle-tab" type="button" data-info-tab="${tab.key}" aria-pressed="${tab.key === active}"
            aria-controls="info-panel">${icon(tab.icon)}${tab.label}</button>`)}
      </div>
      <div id="info-panel">${active === 'cast' ? castPanel(show, info, castLang) : overviewFacts(show, season, info.credits.translator)}</div>
    </section>`;
}

/** Đồng hồ tự dừng khi người xem rời trang và vẽ lại trang khi tới giờ chiếu. */
function startCountdown(box, platform, airing, onReached) {
  const target = airing.next;
  if (!target) return;

  const episode = episodeNumber(platform, airing.aired + 1);
  mount(box, html`
    <span class="countdown__label">Tập ${episode} sẽ chiếu sau</span>
    <span class="countdown__units">${COUNTDOWN_UNITS.map((unit) => html`
      <span class="countdown__unit"><b data-countdown-value></b><small>${unit}</small></span>`)}
    </span>`);

  const values = box.querySelectorAll('[data-countdown-value]');
  const tick = () => {
    const remaining = target - Date.now();
    if (!box.isConnected) return clearInterval(timer);
    if (remaining <= 0) {
      clearInterval(timer);
      return onReached();
    }
    const seconds = Math.floor(remaining / 1e3);
    const parts = [Math.floor(seconds / 86400), Math.floor((seconds % 86400) / 3600), Math.floor((seconds % 3600) / 60), seconds % 60];
    parts.forEach((part, index) => { values[index].textContent = padNumber(part); });
    return undefined;
  };

  const timer = setInterval(tick, 1e3);
  tick();
}

export function mountDetail(root, { catalog, showId, backPath }) {
  const show = catalog.shows.find((item) => item.id === showId);
  if (!show) {
    mount(root, notFoundPage('Không tìm thấy anime này', 'Có thể đường dẫn đã cũ hoặc phim chưa có trên A4VFamily. Bạn thử tìm lại theo tên nhé.'));
    return null;
  }

  const season = catalog.seasons.find((item) => item.key === show.season);
  const people = catalog.people ?? new Map();
  const groups = subtitleGroups(show);
  const saved = progressOf(show.id);
  const savedGroup = groups.findIndex(({ kind }) => kind === saved?.group);
  let group = Math.max(savedGroup, 0);
  let selected = savedGroup < 0 ? 0 : Math.max(groups[group].platforms.findIndex(({ name }) => name === saved.platform), 0);
  let castLang = 'ja';
  let infoPanel = 'overview';

  const currentPlatform = () => groups[group].platforms[selected];
  const watchedEpisode = () => progressOf(show.id)?.episode ?? 0;
  const progressSource = () => ({ platform: currentPlatform().name, group: groups[group].kind });

  /** Cập nhật dấu đã xem tại chỗ, không vẽ lại trang để video đang phát không bị dừng. */
  function paintProgress() {
    const watched = watchedEpisode();
    root.querySelectorAll('[data-episode]').forEach((item) => {
      item.classList.toggle('episode--watched', Number(item.dataset.episode) <= watched);
    });
    const picker = root.querySelector('[data-watch-progress]');
    if (picker) picker.value = watched;
  }

  function markEpisode(episode) {
    recordEpisode(show.id, episode, progressSource());
    paintProgress();
  }

  function playEpisode(episode, airing) {
    const platform = currentPlatform();
    const box = root.querySelector('#episode-player');
    box.replaceChildren(createVideoFrame(
      youtubeEmbedUrl(episodeVideo(platform, episode)),
      `Tập ${episodeLabel(platform, episode)} – ${show.title}`,
    ));
    mount(root.querySelector('#player-caption'), playerCaption(platform, airing, episode));
    markEpisode(episode);
    root.querySelectorAll('.episode[data-play-episode]').forEach((button) => {
      button.setAttribute('aria-pressed', Number(button.dataset.playEpisode) === episode);
    });
    box.scrollIntoView({ block: 'nearest' });
  }

  function render() {
    const platform = currentPlatform();
    const airing = airingOf(show, Date.now(), platform);

    mount(root, html`
      <article class="detail">
        ${breadcrumb(show, season)}
        <a class="btn btn-icon detail__back" href="${backPath}" aria-label="Quay lại" data-bs-title="Quay lại">${icon('arrow_back')}</a>
        <header class="detail-head">
          ${poster(show, 'poster--large', { alt: `Poster ${show.title}`, eager: true })}
          <div class="detail-head__body">
            ${statusBadge(airing.status)}
            <h1 tabindex="-1">${show.title}</h1>
            <p class="detail-head__alt">${show.altTitle}</p>
            ${actions(show)}
          </div>
        </header>
        <p class="detail-facts">${showFacts(show, season, Date.now())}</p>
        ${synopsisBlock(show)}
        <div class="countdown" id="countdown"></div>
        ${show.unavailable
          ? html`<p class="detail-notice">${icon('info')}Hiện chưa có nơi xem bản quyền tại Việt Nam.</p>`
          : watchSection(show, platform, airing, { groups, group, selected, watched: watchedEpisode() })}
        ${seriesSection(show)}
        ${trailerSection(show)}
        <div id="info">${infoSection(show, season, people, { panel: infoPanel, castLang })}</div>
        ${season ? relatedShows(show, season, catalog.shows) : ''}
      </article>`);

    // Tập vừa chiếu chưa có link: thử tìm trong playlist, không làm gián đoạn video đang phát.
    addLatestEpisodes(platform, airing).then((added) => {
      const samePage = root.querySelector('.detail') && currentPlatform() === platform;
      if (added && samePage && !root.querySelector('.video-frame iframe')) render();
    });

    // Tới giờ chiếu thì vẽ lại trang, trừ khi người xem đang phát video.
    startCountdown(root.querySelector('#countdown'), platform, airing, () => {
      if (!root.querySelector('.video-frame iframe')) render();
    });

    root.querySelector('.detail').addEventListener('click', (event) => {
      const subtitle = event.target.closest('[data-group]');
      if (subtitle) {
        group = Number(subtitle.dataset.group);
        selected = 0;
        render();
        root.querySelector(`[data-group="${group}"]`).focus();
        return;
      }
      const tab = event.target.closest('[data-platform]');
      if (tab) {
        selected = Number(tab.dataset.platform);
        render();
        root.querySelector(`[data-platform="${selected}"]`).focus();
        return;
      }
      const episode = event.target.closest('[data-play-episode]');
      if (episode) {
        playEpisode(Number(episode.dataset.playEpisode), airing);
        return;
      }
      const opened = event.target.closest('[data-watch-episode]');
      if (opened) {
        markEpisode(Number(opened.dataset.watchEpisode));
        return;
      }
      // Đổi tab ngôn ngữ chỉ vẽ lại phần nhân vật, video đang phát không bị dừng.
      const infoTab = event.target.closest('[data-info-tab]');
      const castTab = event.target.closest('[data-cast-lang]');
      if (infoTab || castTab) {
        if (infoTab) infoPanel = infoTab.dataset.infoTab;
        if (castTab) castLang = castTab.dataset.castLang;
        const paintInfo = () => mount(root.querySelector('#info'), infoSection(show, season, people, { panel: infoPanel, castLang }));
        paintInfo();
        root.querySelector(infoTab ? `[data-info-tab="${infoPanel}"]` : `[data-cast-lang="${castLang}"]`)?.focus();
        if (infoPanel === 'cast' && show.castPending) {
          loadCast(show).then(() => { if (root.querySelector('#info-panel')) paintInfo(); });
        }
        return;
      }
      const trailer = event.target.closest('[data-trailer]');
      if (trailer) playTrailer(trailer, show.trailer);
    });

    root.querySelector('.detail').addEventListener('change', (event) => {
      if (!event.target.matches('[data-watch-progress]')) return;
      const episode = Number(event.target.value);
      const stored = episode ? setProgress(show.id, episode, progressSource()) : clearProgress(show.id);
      paintProgress();
      if (!stored) notify(html`Trình duyệt không cho lưu tiến độ, nên sẽ mất khi tải lại trang.`);
    });
  }

  render();
  return null;
}

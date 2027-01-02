// Dựng bản tĩnh của website vào thư mục dist: mỗi trang là một file HTML có sẵn nội dung,
// nên công cụ tìm kiếm không chạy JavaScript vẫn đọc được. Nội dung chụp từ chính ứng dụng,
// vì vậy người xem và công cụ tìm kiếm luôn thấy cùng một thứ.
// Cần: npm i --no-save playwright && npx playwright install chromium
// Chạy: node scripts/build.mjs
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { chromium } from "playwright";
import { PLATFORM_PAGES, SITE_URL } from "../js/config.js";
import { normalizeCatalog } from "../js/domain/catalog.js";
import { airingOf } from "../js/domain/shows.js";
import { isIndexableShow } from "../js/domain/indexing.js";
import { hasVietnameseRelease, PATHS, platformPath, seasonPath, showPath } from "../js/lib/paths.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const PORT = Number(process.env.BUILD_PORT) || 8199;
const ORIGIN = `http://localhost:${PORT}`;
const STATIC_FILES = ["robots.txt", "favicon.ico", "og-image.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "manifest.webmanifest", "poster.php", "tap-moi.php", "sua-nhanh.php", "doi-ten.php", "lich-dich.php", "lich-dich-nhan.php", "lich-dich-kho.php"];
/** Số mùa gần nhất tính cả mùa hiện tại giữ trong data.js. Phim cũ hơn vào kho tra cứu. */
const RECENT_SEASONS = 4;
const now = Date.now();
const today = new Date(now).toISOString().slice(0, 10);

const escapeXml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const escapeAttr = (text) => String(text).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Người đã đồng ý hiện tên, kèm id phim họ tham gia (w). Chưa có file thì coi như chưa có ai. */
async function loadPeople() {
  try {
    return JSON.parse(await readFile(join(root, "nhan-su.json"), "utf8")).filter((person) => person.shown);
  } catch {
    return [];
  }
}
const personPagePath = (person) => `/nhan-su/${person.id}`;
/** Giống MIN_INDEXED_WORKS trong js/domain/seo.js: trang có ít phim quá không đưa vào sitemap. */
const MIN_INDEXED_WORKS = 3;

async function loadCatalog() {
  const context = {};
  vm.createContext(context);
  vm.runInContext(`${await readFile(join(root, "data.js"), "utf8")};this.seasons=SEASONS;this.shows=SHOWS;this.dataTime=typeof DATA_TIME==="number"?DATA_TIME:0;`, context);
  return { ...normalizeCatalog(context.seasons, context.shows), rawSeasons: context.seasons, rawShows: context.shows, dataTime: context.dataTime };
}

const SEASON_FAMILIES = ["winter", "spring", "summer", "fall"];
const seasonIndex = (key) => {
  const [family, year] = key.split("-");
  return Number(year) * 4 + SEASON_FAMILIES.indexOf(family);
};

/** data.js chỉ giữ mùa gần đây và phim còn đang chiếu; phim cũ tách thành chỉ mục và từng file theo mùa. */
async function writeData({ rawSeasons, rawShows, shows, dataTime }) {
  const date = new Date(now);
  const cutoff = date.getUTCFullYear() * 4 + Math.floor(date.getUTCMonth() / 3) - RECENT_SEASONS + 1;
  const isRecent = (raw, index) => seasonIndex(raw.s) >= cutoff || airingOf(shows[index], now).status !== "done";
  const recent = rawShows.filter(isRecent);
  const older = rawShows.filter((raw, index) => !isRecent(raw, index) && !raw.nsfw);

  // Mô tả chỉ trang phim mới cần, nên tách khỏi data.js. md đánh dấu phim có mô tả ở file riêng.
  const light = recent.map(({ d, ...raw }) => (d ? { ...raw, md: 1 } : raw));
  await writeFile(join(dist, "data.js"), `/* Tạo tự động. */\nconst DATA_TIME=${dataTime};\nconst SEASONS=${JSON.stringify(rawSeasons)};\nconst SHOWS=${JSON.stringify(light)};\n`);
  await writeFile(join(dist, "kho.json"), JSON.stringify(older.map((raw) => ({
    id: raw.id, s: raw.s, t: raw.t, ...(raw.en ? { en: raw.en } : {}), alt: raw.alt, ...(raw.img ? { img: raw.img } : {}), g: raw.g,
    p: [...new Set(raw.ps.filter((platform) => !/eng/i.test(platform.lang)).map((platform) => platform.n))],
    f: [...new Set(raw.ps.filter((platform) => platform.free).map((platform) => platform.n))],
    l: [...new Set(raw.ps.flatMap((platform) => [platform.lang, ...(platform.dub ? ["Lồng tiếng"] : [])]))],
  }))));
  await mkdir(join(dist, "du-lieu"), { recursive: true });
  for (const key of new Set(recent.map((raw) => raw.s))) {
    const synopses = recent.filter((raw) => raw.s === key && raw.d).map((raw) => [raw.id, raw.d]);
    await writeFile(join(dist, "du-lieu", `mo-ta-${key}.json`), JSON.stringify(Object.fromEntries(synopses)));
  }
  for (const key of new Set(older.map((raw) => raw.s))) {
    await writeFile(join(dist, "du-lieu", `mua-${key}.json`), JSON.stringify(older.filter((raw) => raw.s === key)));
  }
  // Nhân vật + seiyuu: một file mỗi mùa, trang phim chỉ tải khi người xem mở tab Thông tin chi tiết.
  let cast = {};
  try { cast = JSON.parse(await readFile(join(root, "data/nhan-vat.json"), "utf8")); } catch { /* chưa có nhân vật */ }
  const withCast = rawShows.filter((raw) => raw.hc && cast[raw.id]?.ch?.length);
  for (const key of new Set(withCast.map((raw) => raw.s))) {
    const entries = withCast.filter((raw) => raw.s === key).map((raw) => [raw.id, cast[raw.id].ch]);
    await writeFile(join(dist, "du-lieu", `nhan-vat-${key}.json`), JSON.stringify(Object.fromEntries(entries)));
  }
  console.log(`data.js: ${recent.length} phim; kho tra cứu: ${older.length} phim; ${withCast.length} phim có nhân vật.`);
}

const sha = (data) => createHash("sha256").update(data).digest("hex");

/** Phiên bản theo nội dung css và js, để lần dựng chỉ đổi dữ liệu không làm đổi mọi trang. */
async function codeVersion() {
  const parts = await Promise.all(["css", "js"].map(async (dir) => {
    const files = (await readdir(join(root, dir), { recursive: true })).filter((file) => /\.(css|js)$/.test(file)).sort();
    return Promise.all(files.map((file) => readFile(join(root, dir, file))));
  }));
  return sha(Buffer.concat(parts.flat())).slice(0, 8);
}

async function writeManifest() {
  const entries = await readdir(dist, { recursive: true, withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile())
    .map((entry) => relative(dist, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .filter((file) => ![".nojekyll", "CNAME", "deploy-manifest.json"].includes(file));
  const manifest = {};
  for (const file of files.sort()) manifest[file] = sha(await readFile(join(dist, file))).slice(0, 16);
  await writeFile(join(dist, "deploy-manifest.json"), JSON.stringify(manifest));
}

const isIndexable = (show) => isIndexableShow(show, now);
const hasVietnamese = (show) => hasVietnameseRelease(show.filterLanguages, show.nsfw);

/** Ngày gần nhất nội dung trang phim đổi thật sự: tập mới nhất đã chiếu. */
function lastChange(show) {
  const airing = airingOf(show, now);
  const time = airing.aired ? airing.timeOf(airing.aired) : Date.parse(show.firstAiredAt);
  return new Date(Math.min(time, now)).toISOString().slice(0, 10);
}

function sitemap({ seasons, shows }, people) {
  const listed = shows.filter(isIndexable);
  // Trang mùa giữ như trước: mùa nào có phim bản tiếng Việt thì vào sitemap.
  const keys = new Set(shows.filter(hasVietnamese).map((show) => show.season));
  const entries = [
    [PATHS.home, today], [PATHS.search, today], [PATHS.tierList, ""], [PATHS.about, ""], [PATHS.aboutSite, ""], [PATHS.aboutEn, ""],
    ...PLATFORM_PAGES.map((platform) => [platformPath(platform.slug), today]),
    ...seasons.filter((season) => keys.has(season.key)).map((season) => [seasonPath(season.key), today]),
    ...listed.map((show) => [showPath(show.id, show.title), lastChange(show)]),
    ...people.filter((person) => (person.w ?? []).length >= MIN_INDEXED_WORKS).map((person) => [personPagePath(person), ""]),
  ];
  const urls = entries.map(([path, date]) =>
    `  <url><loc>${escapeXml(SITE_URL + path)}</loc>${date ? `<lastmod>${date}</lastmod>` : ""}</url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

function setHead(template, seo) {
  const metaName = (html, name, value) => html.replace(new RegExp(`<meta name="${name}"[^>]*>`), `<meta name="${name}" content="${escapeAttr(value)}">`);
  const metaProp = (html, name, value) => html.replace(new RegExp(`<meta property="og:${name}"[^>]*>`), `<meta property="og:${name}" content="${escapeAttr(value)}">`);
  let html = template.replace(/<title>.*?<\/title>/s, `<title>${escapeAttr(seo.title)}</title>`);
  html = metaName(html, "description", seo.description);
  html = metaName(html, "robots", seo.robots);
  for (const name of ["title", "description", "url", "image", "type"]) html = metaProp(html, name, seo[`og_${name}`]);
  html = html.replace(/<link rel="canonical"[^>]*>/, seo.canonical ? `<link rel="canonical" href="${escapeAttr(seo.canonical)}">` : "");
  html = html.replace(/<html lang="[^"]*">/, `<html lang="${escapeAttr(seo.lang || "vi")}">`);
  if (seo.og_locale) html = html.replace(/<meta property="og:locale"[^>]*>/, `<meta property="og:locale" content="${escapeAttr(seo.og_locale)}">`);
  if (seo.alternates?.length) {
    const links = seo.alternates.map(([code, href]) => `  <link rel="alternate" hreflang="${escapeAttr(code)}" href="${escapeAttr(href)}">`).join("\n");
    html = html.replace("</head>", `${links}\n</head>`);
  }
  if (seo.jsonLd) html = html.replace("</head>", `  <script type="application/ld+json" id="page-jsonld">${seo.jsonLd.replace(/</g, "\\u003c")}</script>\n</head>`);
  return html;
}

/**
 * Font icon Material Symbols đầy đủ nặng hơn 500 KB. Google Fonts cho tải riêng các icon cần (icon_names),
 * nên lấy mọi chuỗi trong js/ và index.html trùng tên một icon. Thừa vài tên không sao; thiếu thì icon hiện thành chữ.
 * Không tải được danh sách tên icon thì giữ font đầy đủ.
 */
const ICON_NAMES_URL = "https://raw.githubusercontent.com/google/material-design-icons/master/variablefont/MaterialSymbolsRounded%5BFILL,GRAD,opsz,wght%5D.codepoints";

async function sourceFiles(dir) {
  const entries = await readdir(join(root, dir), { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => (entry.isDirectory()
    ? sourceFiles(join(dir, entry.name))
    : entry.name.endsWith(".js") ? [join(dir, entry.name)] : [])));
  return nested.flat();
}

async function subsetIconFont(template) {
  const link = /https:\/\/fonts\.googleapis\.com\/css2\?family=Material\+Symbols\+Rounded:[^"&]+(&amp;|&)display=block/;
  const match = template.match(link);
  if (!match) return template;
  try {
    const response = await fetch(ICON_NAMES_URL, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const known = new Set((await response.text()).split("\n").map((line) => line.split(" ")[0]).filter(Boolean));
    if (known.size < 1000) throw new Error("danh sách icon quá ngắn");
    const used = new Set();
    for (const file of [...await sourceFiles("js"), "index.html"]) {
      const text = await readFile(join(root, file), "utf8");
      for (const [, name] of text.matchAll(/["'`]([a-z][a-z0-9_]{1,40})["'`]/g)) if (known.has(name)) used.add(name);
    }
    const url = match[0].replace(/(&amp;|&)display=block$/, `$1icon_names=${[...used].sort().join(",")}$1display=block`);
    console.log(`Font icon: chỉ tải ${used.size} icon.`);
    return template.replace(match[0], url);
  } catch (error) {
    console.warn(`Không lấy được danh sách icon (${error.message}), dùng font icon đầy đủ.`);
    return template;
  }
}

/** /phim/<id> (thiếu phần tên) trước đây trả 404. Mỗi phim có thêm một trang nhỏ chuyển sang đường dẫn đầy đủ. */
async function writeShortLinks(shows) {
  let count = 0;
  for (const show of shows) {
    const target = showPath(show.id, show.title);
    const short = `/phim/${show.id}`;
    if (target === short) continue;
    const url = `${SITE_URL}${target}`;
    await writeFile(join(dist, `${short.slice(1)}.html`), `<!doctype html>
<html lang="vi"><head><meta charset="utf-8">
<title>${escapeAttr(show.title)}</title>
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="${escapeAttr(url)}">
<meta http-equiv="refresh" content="0; url=${escapeAttr(target)}">
<script>location.replace(${JSON.stringify(target)} + location.search + location.hash);</script>
</head><body><p><a href="${escapeAttr(target)}">${escapeAttr(show.title)}</a></p></body></html>
`);
    count += 1;
  }
  return count;
}

const setMain = (template, content) => template.replace(/(<main[^>]*>)[\s\S]*?(<\/main>)/, (_, open, close) => `${open}${content}${close}`);

function outputFile(path) {
  if (path === "/") return "index.html";
  return `${path.slice(1)}.html`;
}

/** Ứng dụng chạy thật trong Chromium, mỗi đường dẫn được đọc lại từ DOM. */
async function capture(paths) {
  const server = spawn("node", ["scripts/serve.mjs", String(PORT)], { cwd: root, env: { ...process.env, NO_OPEN: "1" }, stdio: "ignore" });
  await new Promise((resolve) => setTimeout(resolve, 800));
  const browser = await chromium.launch();
  const context = await browser.newContext({ locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh" });
  const page = await context.newPage();
  // Chỉ cần nội dung: không tải ảnh, font, Bootstrap. Tooltip không ảnh hưởng nội dung nên dùng bản giả.
  await page.addInitScript(() => {
    class Stub { static getInstance() { return null; } static getOrCreateInstance() { return new Stub(); } show() {} hide() {} dispose() {} }
    window.bootstrap = new Proxy({}, { get: () => Stub });
  });
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
  page.on("pageerror", (error) => { throw error; });
  await page.goto(`${ORIGIN}/`);
  await page.waitForSelector("#main h1", { state: "attached" });
  const pages = [];
  for (const path of paths) {
    const seo = await page.evaluate(async (target) => {
      history.pushState(null, "", target);
      dispatchEvent(new PopStateEvent("popstate"));
      await new Promise((resolve) => setTimeout(resolve, 0));
      const meta = (selector) => document.head.querySelector(selector)?.getAttribute("content") ?? "";
      // Đồng hồ đếm ngược chỉ có nghĩa khi đang chạy, không đưa con số đứng yên vào HTML tĩnh.
      const main = document.querySelector("#main").cloneNode(true);
      main.querySelectorAll("#countdown").forEach((box) => box.replaceChildren());
      return {
        title: document.title,
        description: meta('meta[name="description"]'),
        robots: meta('meta[name="robots"]'),
        canonical: document.head.querySelector('link[rel="canonical"]')?.href ?? "",
        og_title: meta('meta[property="og:title"]'), og_description: meta('meta[property="og:description"]'),
        og_url: meta('meta[property="og:url"]'), og_image: meta('meta[property="og:image"]'), og_type: meta('meta[property="og:type"]'),
        jsonLd: document.head.querySelector("#page-jsonld")?.textContent ?? "",
        lang: document.documentElement.lang || "vi",
        og_locale: meta('meta[property="og:locale"]'),
        alternates: [...document.head.querySelectorAll('link[rel="alternate"][hreflang]')].map((link) => [link.hreflang, link.href]),
        main: main.innerHTML,
      };
    }, path);
    pages.push({ path, seo });
  }
  await browser.close();
  server.kill();
  return pages;
}

/** Khoá bí mật của sua-nhanh.php lấy từ secret QUAN_TRI_KEY, không bao giờ nằm trong repo. Thiếu khoá thì bỏ qua. */
async function writeQuickEditKey() {
  const key = process.env.QUAN_TRI_KEY ?? "";
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(key)) {
    if (key) console.warn("QUAN_TRI_KEY sai định dạng (cần 32–128 ký tự chữ, số, - hoặc _), chưa bật sửa nhanh.");
    return;
  }
  await writeFile(join(dist, "sua-nhanh-khoa.php"), `<?php return '${key}';\n`);
}

/** Ảnh xem trước khi chia sẻ link, chụp từ scripts/anh-chia-se.html. Lỗi thì dùng ảnh cũ để link vẫn có ảnh. */
const SHARE_IMAGE = "og-vi-chan.png";
async function renderShareImage() {
  const target = join(dist, SHARE_IMAGE);
  try {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.goto(`file://${join(root, "scripts/anh-chia-se.html")}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: target });
    await browser.close();
  } catch (error) {
    console.warn(`Không chụp được ảnh chia sẻ, dùng og-image.png: ${error.message}`);
    await cp(join(root, "og-image.png"), target);
  }
}

async function main() {
  const catalog = await loadCatalog();
  const people = await loadPeople();
  await rm(dist, { recursive: true, force: true });
  await mkdir(dist, { recursive: true });
  const version = await codeVersion();
  // css và js nằm trong thư mục riêng của từng phiên bản. Khi tải lên host, file mới không đè file cũ,
  // nên trang cũ vẫn chạy trọn vẹn và mỗi trang chỉ đổi sang phiên bản mới khi HTML của nó được thay.
  const assets = `v/${version}`;
  const template = await subsetIconFont((await readFile(join(root, "index.html"), "utf8"))
    .replace(/"\/(css|js)\/(tokens\.css|app\.css|app\.js)\?v=[^"]+"/g, `"/${assets}/$1/$2"`));

  await Promise.all(["logos", "images"].map((dir) => cp(join(root, dir), join(dist, dir), { recursive: true })));
  await Promise.all(["css", "js"].map((dir) => cp(join(root, dir), join(dist, assets, dir), { recursive: true })));
  await mkdir(join(dist, "js"), { recursive: true });
  await cp(join(root, "js/theme-init.js"), join(dist, "js/theme-init.js"));
  await Promise.all(STATIC_FILES.map((file) => cp(join(root, file), join(dist, file))));
  await renderShareImage();
  await writeQuickEditKey();
  // Khi đã dựng bản tĩnh, data.js nằm ngay trên website nên không cần đọc từ GitHub Pages nữa.
  const config = await readFile(join(dist, assets, "js/config.js"), "utf8");
  await writeFile(join(dist, assets, "js/config.js"), config.replace(/REMOTE_DATA_URL = '[^']*'/, "REMOTE_DATA_URL = ''"));
  await writeFile(join(dist, "sw.js"), (await readFile(join(root, "sw.js"), "utf8")).replace("__VERSION__", version));
  await writeData(catalog);
  await writeFile(join(dist, "nhan-su.json"), JSON.stringify(people));
  const key = (await readFile(join(root, "deploy/indexnow-key.txt"), "utf8")).trim();
  await writeFile(join(dist, `${key}.txt`), key);
  await writeFile(join(dist, ".nojekyll"), "");
  await writeFile(join(dist, "CNAME"), `${new URL(SITE_URL).hostname}\n`);
  await writeFile(join(dist, "sitemap.xml"), sitemap(catalog, people));

  const paths = [
    PATHS.home, PATHS.seasons, PATHS.search, PATHS.tierList, PATHS.about, PATHS.aboutSite, PATHS.aboutEn,
    ...PLATFORM_PAGES.map((platform) => platformPath(platform.slug)),
    ...catalog.seasons.map((season) => seasonPath(season.key)),
    ...catalog.shows.map((show) => showPath(show.id, show.title)),
    ...people.map(personPagePath),
    PATHS.list,
    PATHS.mine, // để cuối vì trang này bật bộ lọc "Phim của tôi"
    "/404",
  ];
  const pages = await capture(paths);
  for (const { path, seo } of pages) {
    const notFound = path === "/404";
    const file = join(dist, notFound ? "404.html" : outputFile(path));
    const head = setHead(template, notFound ? { ...seo, canonical: "" } : seo);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, setMain(head, seo.main));
  }
  const shortLinks = await writeShortLinks(catalog.shows);
  console.log(`Link rút gọn /phim/<id>: ${shortLinks} trang chuyển hướng.`);
  await writeManifest();
  console.log(`Đã dựng ${pages.length} trang, trong đó ${catalog.shows.filter(isIndexable).length} trang phim đưa vào sitemap.`);
}

main().catch((error) => { console.error(error); process.exit(1); });

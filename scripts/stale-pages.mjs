// Tìm trang phim còn trên host nhưng không thuộc bản vừa dựng: phim đã đổi tên, đã ẩn hoặc đã bỏ.
// Nhận danh sách file của public_html/phim qua stdin, ghi lệnh xóa vào upload/stale.lftp.
// Chỉ đụng tới file do scripts/build.mjs tạo, có dạng <id>.html hoặc <id>-<tên>.html.
import { readFile, rm, writeFile } from "node:fs/promises";
import { text } from "node:stream/consumers";

const OUTPUT = "upload/stale.lftp";
/** Nhiều hơn mức này thường là dữ liệu dựng bị thiếu, nên không xóa gì và để người kiểm tra. */
const MAX_STALE = 60;

const manifest = JSON.parse(await readFile("dist/deploy-manifest.json", "utf8"));
const onHost = (await text(process.stdin)).split("\n").map((line) => line.trim().split("/").pop());
const stale = onHost.filter((name) => /^\d+(-[a-z0-9-]+)?\.html$/.test(name) && !manifest[`phim/${name}`]);

await rm(OUTPUT, { force: true });
if (stale.length > MAX_STALE) {
  console.error(`::warning::Có ${stale.length} trang phim thừa trên host, vượt mức ${MAX_STALE} nên không xóa. Hãy kiểm tra dữ liệu.`);
} else if (stale.length) {
  await writeFile(OUTPUT, `${stale.map((name) => `rm -f "public_html/phim/${name}"`).join("\n")}\n`);
  console.error(`Xóa ${stale.length} trang phim thừa:\n${stale.join("\n")}`);
} else {
  console.error("Không có trang phim thừa.");
}

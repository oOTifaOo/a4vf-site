/* Trang phim nào đưa cho Google.
 * Web có hơn 1.200 trang phim mà mới lên Google từ tháng 11/2026, nên Google chỉ giữ một phần và bỏ dần
 * cả trang đang có người tìm. Để Google dồn lượt ghé vào trang có giá trị, chỉ đưa vào sitemap và cho index:
 *   - phim có bản tiếng Việt (như trước) và
 *   - thuộc mùa hiện tại, mùa trước hoặc các mùa sau, hoặc còn đang chiếu, hoặc nằm trong KEEP_INDEXED.
 * Mùa tự đổi theo ngày, nên phim mùa vừa hết sẽ tự ra khỏi sitemap sau một mùa.
 * Trang không được chọn vẫn mở bình thường, chỉ gắn noindex, follow.
 */

import { hasVietnameseRelease } from '../lib/paths.js';
import { airingOf } from './shows.js';

const FAMILIES = ['winter', 'spring', 'summer', 'fall'];
const seasonNumber = (key) => {
  const [family, year] = String(key).split('-');
  return Number(year) * 4 + FAMILIES.indexOf(family);
};
const currentSeasonNumber = (now) => {
  const date = new Date(now);
  return date.getUTCFullYear() * 4 + Math.floor(date.getUTCMonth() / 3);
};

/**
 * Phim mùa cũ vẫn giữ cho Google. Lập ngày 23/12/2026 từ:
 * 39 phim đã có lượt hiển thị trên Google (Search Console, 90 ngày tới 21/12/2026), rồi
 * 150 phim mùa cũ có nhiều người theo dõi nhất trên AniList.
 * Rà soát lại khi làm SEO định kỳ: thêm phim mới có lượt tìm, bớt phim lâu không có lượt nào.
 */
export const KEEP_INDEXED = new Set([
  // Đã có lượt hiển thị trên Google
  3467, // Bí mật của Nogizaka Haruka
  21244, // HAIKYU!! THE MOVIE: The Winner and the Loser
  20717, // Nobunaga Concerto
  20773, // GANGSTA.
  195886, // Fei Ren Zai 3rd Season
  111322, // Sự Trỗi Dậy Của Khiên Hiệp Sĩ (Phần 3)
  460, // Vua Hải Tặc: Cuộc phiêu lưu đến đảo máy đồng hồ
  443, // Onegai ☆ Teacher
  156896, // Học Viện Nghệ Sĩ Ảo
  132096, // Mini Dragon
  16706, // Thế Giới Chỉ Có Thánh Thần Biết: Nữ Thần
  190704, // Nữ Chủ Kanan Thực Ra Rất Dễ Dụ
  180812, // Sau khi rời khỏi tổ đội hạng A, tôi thám hiểm mê cung cùng đệ tử cũ
  4550, // Hyakko
  20031, // D-Frag!
  2386, // one piece Dream Soccer King!
  126213, // Sau khi bị đá khỏi tổ đội Anh hùng vì không phải đồng đội thực sự
  19117, // Love song dedicated to a certain pilot
  20704, // Against Magic Academy 35 Test Team
  186190, // Alma-chan Wants to Be a Family!
  21485, // Vua Hải Tặc: Cuộc phiêu lưu đến Nebulandia
  110867, // Nhân viên văn phòng động vật Châu Phi
  185993, // Noble Reincarnation: Born Blessed, So I'll Obtain Ultimate Power
  6023, // Bí mật của Nogizaka Haruka Mùa 2
  97766, // Gamers!
  464, // Vua Hải Tặc: Nam tước Omatsuri và hòn đảo bí mật
  108987, // SAKUGAN
  172416, // Câu chuyện về anh hùng thám hiểm bắt đầu từ một kẻ tầm thường
  1477, // Thợ Săn Thành Phố: Dịch Vụ Bí Mật
  21855, // UQ Holder!
  199439, // The Man From Dao Xiang Cun
  139353, // Thị Trấn Gấu Mèo Trong Điện Thoại Mùa 2
  171457, // Makeine: Too Many Losing Heroines!
  116267, // Tóm Lại Em Rất Dễ Thương
  2490, // One Piece: Take Aim! The Pirate Baseball King
  1531, // Hoả nhãn của Shana: Chuyến ngoại khoá suối nước nóng
  459, // Vua Hải Tặc: Đảo Châu Báu
  1475, // Thợ Săn Thành Phố: Cuộc chiến tại khách sạn Bay City
  196012, // MAO
  // Có khách từ link WordPress cũ chuyển hướng sang (Search Console 28 ngày tới 27/12/2026)
  180228, // Go For It, Nakamura-kun!!
  21457, // CLB Mỹ Thuật Này Chắc Chắn Có Vấn Đề!
  176298, // Tales of Wedding Rings Season 2
  134252, // Life With an Ordinary Guy Who Reincarnated Into a Total Fantasy Knockout
  172355, // Thám Tử Loạn Trí (Mùa 2)
  179965, // Please Put Them On, Takamine-san
  139825, // Cuộc thập tự chinh cuối cùng của chúng ta hoặc Sự trỗi dậy của thế giới mới Phần 2
  169698, // TADAIMA, OKAERI
  130586, // Đại ma vương mạnh nhất lịch sử chuyển sinh thành dân làng A
  164299, // Tiểu Thư Trùng Sinh Chinh Phục Long Đế Bệ Hạ
  177104, // Tôi là Thoại thuật sư hỗ trợ cực ác dẫn dắt gia tộc mạnh nhất thế giới
  114043, // Vua Đầu Bếp Soma Mùa 5
  170650, // Tôi muốn bỏ chạy khỏi chương trình giáo dục hoàng tử phi
  182483, // Công Chúa Chiến Binh Và Vua Dã Nhân
  137312, // Cuộc phản công của nữ cảnh sát trong chiếc bốt nhỏ
  112716, // Muv-Luv Alternative
  167143, // I May Be a Guild Receptionist, but I’ll Solo Any Boss to Clock Out on Time
  129191, // Hiền Giả Mạnh Nhất Với Dấu Ấn Yếu Nhất
  104647, // Chuyển sinh trở thành tiểu thư độc ác
  174654, // Bằng Cách Nào Đó Tôi Bắt Đầu Sống Chung Với Một NEET Otaku Kunoichi
  163146, // Blue Lock VS. U-20 Japan
  106509, // Lúc đó tôi đã chuyển sinh thành Slime OAD
  104198, // Quán cà phê thỏ (BLOOM)
  163135, // DEMON LORD 2099
  103118, // Đội Âm Nhạc Ma Pháp Liên Minh Hàng Không Không Quân - Luminous Witches
  // Mùa cũ được theo dõi nhiều nhất trên AniList
  16498, // Đại chiến người Khổng Lồ S1
  101922, // Thanh Gươm Diệt Quỷ
  113415, // Chú Thuật Hồi Chiến - Jujutsu Kaisen
  21459, // My Hero Academia: Học Viện Anh Hùng (Phần 1)
  11061, // Hunter x Hunter
  21087, // One Punch Man
  21, // Vua Hải Tặc
  20958, // Đại Chiến Titan (Phần 2)
  20, // Naruto
  11757, // Đao Kiếm Thần Vực (Phần 1)
  99147, // Đại chiến người Khổng Lồ S3
  21856, // Học Viện Anh Hùng Phần 2
  110277, // Đại chiến người Khổng Lồ: The Final Season - Part 1
  127230, // Chainsaw Man – The Compilation
  21355, // Re:Zero - Bắt đầu lại từ con số 0 tại thế giới khác
  21507, // Mob Psycho 100
  20755, // Lớp học ám sát S1
  1735, // Naruto Shippuden
  100166, // Học Viện Anh Hùng Phần 3
  97940, // Black Clover
  140960, // SPY×FAMILY
  105333, // DR.STONE
  101348, // Vinland Saga
  20613, // Sát Thủ Akame
  19815, // NO GAME NO LIFE
  104276, // Học Viện Anh Hùng Phần 4
  269, // BLEACH
  20789, // Thất hình đại tội S1
  21202, // KONOSUBA-God's Blessing On This Wonderful World!
  1575, // Code Geass
  145064, // Chú Thuật Hồi Chiến - Jujutsu Kaisen Mùa 2
  154587, // Frieren - Pháp sư tiễn táng
  142329, // Thanh Gươm Diệt Quỷ: Kỹ Viện Trấn
  105310, // Fire Force: Biệt Đội Lính Cứu Hỏa (Mùa 1)
  14719, // Cuộc Phiêu Lưu Kỳ Bí của JoJo S1
  101280, // Lúc đó tôi đã chuyển sinh thành Slime
  97668, // One-Punch Man Season 2
  108465, // Thất nghiệp chuyển sinh
  151807, // Solo Leveling: Tôi Thăng Cấp Một Mình 1
  98659, // Chào mừng đến với lớp học đề cao thực lực (S1)
  20594, // Đao Kiếm Thần Vực (Phần 2)
  101338, // Mob Psycho 100 II
  120120, // Tokyo Revengers
  131681, // Đại chiến người Khổng Lồ: The Final Season - Part 2
  132405, // Nàng Búp Bê Thử Đồ Biết Yêu (Phần 1)
  117193, // Học Viện Anh Hùng Phần 5
  120377, // Cyberpunk: Edgerunners
  20832, // OVERLORD
  20923, // Vua Đầu Bếp Soma
  171018, // DAN DA DAN
  15809, // Ma vương đi làm!
  9989, // Chúng ta vẫn chưa biết tên của loài hoa nhìn thấy ngày hôm đó
  108632, // Re:Zero S2
  6702, // Fairy Tail (Hội Pháp Sư)
  145139, // Thanh Gươm Diệt Quỷ: Làng Rèn Kiếm
  21699, // KONOSUBA-God's Blessing On This Wonderful World! Mùa 2
  101347, // Dororo
  2904, // Code Geass S2
  129874, // Thanh Gươm Diệt Quỷ (Phần 2): Chuyến Tàu Vô Tận
  12189, // Kem Đá Hyouka
  113936, // Dr.STONE S2
  150672, // OSHI NO KO - Đứa Con Của Thần Tượng
  137822, // BLUE LOCK
  142838, // SPY×FAMILY Phần 2
  103572, // Nhà Có Năm Nàng Dâu
  108511, // Lúc Đó Tôi Đã Chuyển Sinh Thành Slime (Mùa 2)
  130298, // Ta Muốn Trở Thành Chúa Tể Bóng Tối
  133965, // Komi Không Thể Giao Tiếp
  176496, // Solo Leveling: Tôi Thăng Cấp Một Mình (Phần 2)
  114535, // Gửi Em, Người Bất Tử
  113813, // Bạn gái thuê
  101165, // Goblin Slayer
  102883, // Cuộc Phiêu Lưu Kỳ Bí của JoJo S4
  114236, // Fire Force: Biệt Đội Lính Cứu Hỏa (Mùa 2)
  151801, // Mashle: Phép Thuật Và Cơ Bắp
  153288, // Kaiju No.8
  99539, // Thất hình đại tội S2
  166240, // Thanh Gươm Diệt Quỷ: Đại Trụ Đặc Huấn
  21613, // Tanya Chiến Ký
  172463, // Chú Thuật Hồi Chiến Tử Diệt Hồi Du Phần 1
  116742, // Lúc đó tôi đã chuyển sinh thành Slime Mùa 2 Phần 2
  139630, // Học Viện Anh Hùng Phần 6
  146065, // Thất nghiệp chuyển sinh S2
  178025, // GACHIAKUTA
  112301, // Học Viện Ma Vương Phần 1
  120697, // Đừng Chọc Anh Nữa Mà, Nagatoro
  140439, // Mob Psycho 100 III
  145545, // Chào Mừng Đến Lớp Học Đề Cao Thực Lực (Mùa 2)
  853, // Hostclub ở trường Ouran
  21518, // Vua Đầu Bếp Soma Mùa 2
  146984, // Đại chiến người Khổng Lồ: Đại kết cục
  159831, // Xác Sống 100: 100 điều tôi muốn làm trước khi trở thành xác sống
  20596, // Ao Haru Ride - Con Đường Mùa Xuân
  158927, // SPY×FAMILY S2
  11741, // Fate/Zero Phần 2
  147105, // Xưởng phép thuật
  17265, // Kết nối chân trời
  182255, // Frieren - Pháp sư tiễn táng - Phần 2
  109261, // Nhà Có Năm Nàng Dâu ∬
  185660, // Dan Da Dan Phần 2
  124153, // Hội Thanh Niên Lướt Ván SK∞
  16592, // Danganronpa: Học Viện Hi Vọng và Học Sinh Tuyệt Vọng
  21875, // No Game No Life Zero
  99255, // Vua Đầu Bếp Soma Mùa 3
  97938, // Boruto: Naruto Next Generations
  100723, // Học Viện Siêu Anh Hùng: Hai Người Hùng
  127911, // Shikimori-san của tôi không chỉ dễ thương
  166873, // Mushoku Tensei: Jobless Reincarnation Season 2 Part 2
  162804, // Arya Bàn Bên Thỉnh Thoảng Lại Trêu Ghẹo Tôi Bằng Tiếng Nga
  116674, // BLEACH Huyết Chiến Ngàn Năm
  178788, // Thanh Gươm Diệt Quỷ: Vô Hạn Thành I (Movie)
  129898, // Sát thủ đệ nhất thế giới chuyển sinh thành quý tộc ở thế giới khác
  101004, // Dị Thế Ma Vương
  163134, // Re:ZERO Phần 3
  131518, // Dr.STONE S3
  108928, // Thất hình đại tội S3
  21700, // Ông Thầy Vi Diệu
  105156, // Anh Hùng Thận Trọng
  161964, // Ta Muốn Trở Thành Chúa Tể Bóng Tối Phần 2
  154768, // Nàng Búp Bê Thử Đồ Biết Yêu (Phần 2)
  100977, // Khi Tế Bào Làm Việc S1
  151970, // Shangri-La Frontier
  163270, // Wind Breaker (Phần 1)
  20457, // Black Bullet
  156822, // Lúc đó tôi đã chuyển sinh thành Slime S3
  146066, // Chào mừng đến với lớp học đề cao thực lực S3
  105228, // Dorohedoro Season1
  163139, // My Hero Academia 7th Season
  166610, // Mashle: Phép Thuật Và Cơ Bắp (Phần 2)
  114232, // Cạo râu xong, tôi nhặt gái về nhà
  106479, // Vì mình chẳng muốn bị đau nên mình sẽ nâng tối đa lực phòng ngự
  174576, // Wistoria: Trượng và Kiếm
  136804, // KONOSUBA -God's blessing on this wonderful world! 3
  166531, // OSHI NO KO - Đứa Con Của Thần Tượng Mùa 2
  143338, // Thiên Sứ Nhà Bên
  126403, // Người Đại Diện Thời Gian
  125206, // TSUKIMICHI - Moonlit Fantasy
  109963, // Vua Đầu Bếp Soma Mùa 4
  141949, // More Than A Married Couple, But Not Lovers
  20987, // Himouto! Umaruchan
  107693, // Vào Ma Giới rồi đấy! Iruma-kun
  99468, // Karakai Jozu no Takagi-san
  167152, // Sentenced to Be a Hero
  141014, // Tomodachi Game
  99426, // A Place Further Than The Universe
  100183, // Sword Art Online Ngoại Truyện: Gun Gale Online (Phần 1)
  98444, // Dã Ngoại Thảnh Thơi - Yuru Camp
  131083, // Mierukochan - Cô gái có thể nhìn thấy "chúng"
  107201, // Suy luận hư cấu
  178754, // Kaiju No. 8 - Season 2
]);

/** true: trang phim cho index và nằm trong sitemap. Dùng chung cho website và scripts/build.mjs. */
export function isIndexableShow(show, now = Date.now()) {
  if (!hasVietnameseRelease(show.filterLanguages, show.nsfw)) return false;
  if (KEEP_INDEXED.has(show.id) || seasonNumber(show.season) >= currentSeasonNumber(now) - 1) return true;
  return Boolean(show.platforms?.length && show.firstAiredAt) && airingOf(show, now).status !== 'done';
}

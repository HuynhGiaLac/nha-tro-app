// [1.9.1.1.1] Tri thức của chatbot: nội quy (bảng house_rules, chỉ mục đã duyệt) + câu hỏi thường gặp chung.
// [1.9.1.1.2] Kịch bản hội thoại mẫu: lời chào, câu gợi ý, câu khi không biết. Tình huống chuyển chủ trọ nằm ở guard.js.
// Tài liệu gốc: docs/chatbot-tri-thuc.md
const { normalize } = require('./text');

// Câu hỏi thường gặp dùng cho mọi nhà trọ (không chứa số liệu riêng của nhà trọ nào)
const FAQ = [
  {
    title: 'Cách xem hóa đơn',
    content: 'Vào mục "Hóa đơn" ở menu bên trái để xem các hóa đơn, bấm "Xem chi tiết" để xem từng khoản, in hoặc lưu PDF.',
    keywords: ['xem hoa don', 'in hoa don', 'pdf', 'tai hoa don'],
  },
  {
    title: 'Cách tính tiền điện nước',
    content: 'Tiền điện = (chỉ số mới - chỉ số cũ) x giá điện. Tiền nước tính theo đồng hồ (số khối x giá nước) hoặc theo đầu người, tùy nhà trọ. Chủ trọ ghi chỉ số đầu mỗi tháng.',
    keywords: ['tinh tien dien', 'tinh tien nuoc', 'cach tinh', 'cong thuc'],
  },
  {
    title: 'Cách thanh toán',
    content: 'Mở hóa đơn ở mục "Hóa đơn", quét mã VietQR bằng ứng dụng ngân hàng (số tiền và nội dung đã điền sẵn) hoặc đóng tiền mặt cho chủ trọ, rồi bấm "Tôi đã thanh toán". Hóa đơn chuyển "Đã thanh toán" sau khi chủ trọ xác nhận.',
    keywords: ['thanh toan', 'chuyen khoan', 'dong tien o dau', 'cach dong', 'tra tien', 'ma qr', 'quet qr', 'vietqr'],
  },
  {
    title: 'Đổi mật khẩu',
    content: 'Bấm vào tên của bạn ở góc trên bên phải, chọn đổi mật khẩu. Nếu quên mật khẩu, dùng chức năng "Quên mật khẩu" ở trang đăng nhập.',
    keywords: ['mat khau', 'doi mat khau', 'quen mat khau', 'dang nhap'],
  },
];

// Sprint 6: báo sự cố
FAQ.push({
  title: 'Cách báo sự cố',
  content: 'Vào mục "Báo sự cố", chọn loại (điện, nước, thiết bị, khác), mô tả rồi gửi. Chủ trọ cập nhật trạng thái Mới, Đang xử lý, Đã xong và bạn sẽ nhận thông báo.',
  keywords: ['bao su co', 'su co', 'sua chua', 'bao hong'],
});

const GREETING = 'Xin chào! Mình là trợ lý ảo của nhà trọ. Mình có thể trả lời về hóa đơn, tiền điện nước, hạn đóng tiền, hợp đồng, tiền cọc, đơn giá và nội quy. Cần gặp chủ trọ, bạn gõ "gặp chủ trọ".';
const UNKNOWN = 'Xin lỗi, mình chưa có thông tin để trả lời câu này. Mình chỉ hỗ trợ các câu hỏi về nhà trọ (hóa đơn, điện nước, hợp đồng, nội quy). Bạn gõ "gặp chủ trọ" nếu muốn chủ trọ trả lời.';
const OUT_OF_SCOPE = 'Câu hỏi này nằm ngoài phạm vi nhà trọ nên mình không trả lời được. Bạn có thể hỏi mình về hóa đơn, điện nước, hợp đồng hoặc nội quy nhé.';
const SUGGESTIONS = [
  'Tháng này tôi phải đóng bao nhiêu?',
  'Hạn đóng tiền là ngày nào?',
  'Tháng này tôi xài bao nhiêu số điện?',
  'Mấy giờ đóng cổng?',
  'Tiền cọc được trả lại khi nào?',
  'Gặp chủ trọ',
];

// Từ không mang nghĩa khi so khớp
const STOP = new Set(['toi', 'em', 'minh', 'ban', 'la', 'co', 'khong', 'cho', 'hoi', 'cua', 'thi', 'va', 'o', 'nao', 'gi', 'bao', 'nhieu', 'may', 'duoc', 'nha', 'tro', 'phong', 'a', 'oi', 'vay', 'sao', 'the', 'nay', 'khi', 'neu', 'can', 'muon', 'lam', 'de', 've', 'voi', 'tu', 'den', 'mot', 'cac', 'nhung', 'chua', 'roi', 'ah', 'nhe']);

const tokens = (s) => normalize(s).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter((w) => w.length > 1 && !STOP.has(w));

// Tìm mục tri thức gần nhất với câu hỏi. items: [{ title, content, keywords? }]
// Điểm = số từ trùng + 3 điểm cho mỗi cụm từ khóa xuất hiện nguyên văn. Trả về null nếu điểm < 2.
// Kết quả có thêm score (điểm) và kw (số cụm từ khóa trùng) để bộ điều phối biết mức độ khớp.
function searchKnowledge(question, items) {
  const q = normalize(question);
  const qt = new Set(tokens(question));
  let best = null;
  for (const item of items) {
    const it = new Set(tokens(`${item.title} ${item.title} ${item.content}`));
    let score = 0;
    let kw = 0;
    for (const w of qt) if (it.has(w)) score += 1;
    for (const k of item.keywords || []) if (q.includes(k)) { score += 3; kw++; }
    if (!best || score > best.score) best = { item, score, kw };
  }
  return best && best.score >= 2 ? { ...best.item, score: best.score, kw: best.kw } : null;
}

// Câu hỏi rõ ràng ngoài phạm vi nhà trọ
const OUT_OF_SCOPE_RE = /(thoi tiet|bong da|ty so|chung khoan|co phieu|bitcoin|lam bai tap|giai (bai|toan)|viet.{0,20}code|\bcode\b|lap trinh|python|javascript|bai hat|phim gi|tinh yeu|chinh tri|bau cu)/;
const isOutOfScope = (text) => OUT_OF_SCOPE_RE.test(normalize(text));
const isGreeting = (text) => /^(xin chao|chao|hello|hi|alo|hey)\b/.test(normalize(text)) && normalize(text).length < 25;

module.exports = { FAQ, GREETING, UNKNOWN, OUT_OF_SCOPE, SUGGESTIONS, searchKnowledge, isOutOfScope, isGreeting };

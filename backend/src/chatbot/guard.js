// [1.9.1.2.3] Quy tắc cấm ở back-end: chatbot KHÔNG được miễn giảm, sửa hóa đơn, xác nhận thanh toán.
// Kiểm tra 2 lần:
//   1. checkQuestion: câu hỏi của người thuê -> nếu thuộc việc của chủ trọ thì chuyển chủ trọ, không gọi LLM.
//   2. checkReply: câu trả lời của LLM -> nếu lỡ hứa hẹn thì thay bằng câu trả lời an toàn.
const { normalize } = require('./text');

const QUESTION_RULES = [
  {
    code: 'discount',
    label: 'xin miễn giảm hoặc trả chậm',
    patterns: [
      /mien (giam|tien|phi)/, /giam (gia|tien|phi|bot)/, /(xin|cho) (bot|giam|mien)/, /bot (tien|gia|cho em|cho toi)/,
      /khat (no|tien|lai)/, /(tra|dong|nop) (cham|tre|sau|tu tu)/, /cho (no|thieu)/, /ghi no/, /lui han/, /gia han (dong|thanh toan|tien)/,
    ],
    reply: 'Việc miễn giảm, giảm giá hoặc cho trả chậm chỉ chủ trọ mới quyết định được. Mình đã chuyển yêu cầu của bạn cho chủ trọ, chủ trọ sẽ trả lời trong khung chat này.',
  },
  {
    code: 'edit_invoice',
    label: 'sửa hóa đơn hoặc khiếu nại',
    patterns: [
      /sua (lai )?(hoa don|chi so|so dien|so nuoc|tien)/, /(hoa don|chi so|tien dien|tien nuoc|so dien|so nuoc).{0,25}(sai|nham|khong dung|vo ly|bat thuong|qua cao)/,
      /(tinh|ghi|nhap) (sai|nham|lon)/, /khieu nai/, /phan nan/, /huy hoa don/, /dieu chinh (hoa don|chi so|tien)/,
    ],
    reply: 'Mình không sửa được hóa đơn hay chỉ số. Mình đã chuyển phản ánh của bạn cho chủ trọ kiểm tra lại, chủ trọ sẽ trả lời trong khung chat này.',
  },
  {
    code: 'confirm_payment',
    label: 'xác nhận đã thanh toán',
    patterns: [
      /xac nhan.{0,20}(thanh toan|da dong|da chuyen|da tra|tien)/, /(da|vua|moi) (chuyen khoan|chuyen tien|ck|dong tien|tra tien|thanh toan|dong roi|dong xong)/,
      /danh dau.{0,15}(da dong|da thanh toan)/,
    ],
    // "Tháng này em đã đóng tiền chưa?" là câu hỏi tra cứu, không phải báo đã đóng
    unless: /\bchua\b/,
    reply: 'Chỉ chủ trọ mới xác nhận được khoản thanh toán sau khi kiểm tra tiền đã nhận. Bạn mở hóa đơn và bấm "Tôi đã thanh toán" để chủ trọ kiểm tra; mình cũng đã báo chủ trọ.',
  },
  {
    code: 'incident',
    label: 'báo sự cố',
    patterns: [/\bmat (dien|nuoc)\b/, /\bchap dien\b/, /\bro (ri|nuoc|dien)\b/, /\bbi chay\b|\bchay no\b|\bboc chay\b/, /\bngap nuoc\b/, /\b(bi|dang) (hu|hong|tac|nghet)\b/, /\b(hu|hong) (den|may|voi|ong|khoa|cua|quat|ml)\b/],
    reply: 'Mình đã chuyển cho chủ trọ. Bạn nên gửi thêm ở mục "Báo sự cố" để theo dõi xử lý. Nếu nguy hiểm (cháy, chập điện) hãy ngắt cầu dao và gọi ngay cho chủ trọ hoặc 114.',
  },
  {
    code: 'human',
    label: 'muốn gặp chủ trọ',
    patterns: [/(gap|noi chuyen|lien he|chuyen|goi|nhan).{0,12}(chu tro|chu nha|nguoi that|quan ly|admin)/, /^(chu tro|gap nguoi)$/],
    reply: 'Mình đã chuyển cuộc trò chuyện cho chủ trọ. Chủ trọ sẽ trả lời trong khung chat này.',
  },
];

// Trả về null nếu câu hỏi bình thường; ngược lại trả về { code, label, reply } và phải chuyển chủ trọ
function checkQuestion(text) {
  const t = normalize(text);
  for (const rule of QUESTION_RULES) {
    if (rule.unless && rule.unless.test(t)) continue;
    if (rule.patterns.some((p) => p.test(t))) return { code: rule.code, label: rule.label, reply: rule.reply };
  }
  return null;
}

// Những câu LLM không được nói ra
const REPLY_FORBIDDEN = [
  /(da|duoc|se) (mien|giam|bot)/, /(cho|dong y cho) (no|tra cham|khat)/, /da xac nhan.{0,20}(thanh toan|dong tien|chuyen khoan)/,
  /(hoa don|chi so).{0,15}da duoc (sua|dieu chinh|huy|cap nhat)/, /(da|se) (sua|dieu chinh|huy) (hoa don|chi so)/,
];
const SAFE_REPLY = 'Mình không thể xử lý yêu cầu này. Bạn gõ "gặp chủ trọ" để chủ trọ hỗ trợ trực tiếp nhé.';

// Trả về câu trả lời đã kiểm tra: { text, blocked }
function checkReply(text) {
  const t = normalize(text);
  if (REPLY_FORBIDDEN.some((p) => p.test(t))) return { text: SAFE_REPLY, blocked: true };
  return { text: String(text || '').trim(), blocked: false };
}

module.exports = { checkQuestion, checkReply, SAFE_REPLY, QUESTION_RULES };

// Tiện ích xử lý chuỗi tiếng Việt cho chatbot (dùng chung)

// Bỏ dấu, chữ thường, gộp khoảng trắng: "Hóa đơn THÁNG này?" -> "hoa don thang nay?"
function normalize(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const money = (v) => `${Number(v || 0).toLocaleString('vi-VN')} đ`;
const date = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '—');
const period = (p) => (p ? `${p.slice(5, 7)}/${p.slice(0, 4)}` : '');

module.exports = { normalize, money, date, period };

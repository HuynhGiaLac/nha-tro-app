// [1.6.1.2] Tạo mã VietQR theo từng hóa đơn
// - buildVietQRPayload(): tạo chuỗi QR theo chuẩn EMVCo/NAPAS (VietQR) có sẵn số tiền và nội dung chuyển khoản.
//   Mọi ứng dụng ngân hàng tại Việt Nam quét được chuỗi này.
// - vietQRImageUrl(): link ảnh QR của dịch vụ img.vietqr.io (Quick Link, không cần khóa API) để hiển thị trên hóa đơn.
// Thông tin ngân hàng lấy từ bảng houses (bank_bin, bank_account, bank_account_name), chủ trọ nhập ở trang Đơn giá.

// Mã BIN của một số ngân hàng phổ biến (danh sách NAPAS)
const BANKS = {
  970436: 'Vietcombank', 970415: 'VietinBank', 970418: 'BIDV', 970405: 'Agribank', 970407: 'Techcombank',
  970422: 'MB Bank', 970416: 'ACB', 970432: 'VPBank', 970423: 'TPBank', 970403: 'Sacombank',
  970441: 'VIB', 970443: 'SHB', 970437: 'HDBank', 970448: 'OCB', 970426: 'MSB',
  970431: 'Eximbank', 970440: 'SeABank', 970449: 'LPBank', 970428: 'Nam A Bank', 970409: 'Bac A Bank',
};

// CRC-16/CCITT-FALSE (đa thức 0x1021, giá trị đầu 0xFFFF) theo chuẩn EMVCo
function crc16(str) {
  let crc = 0xffff;
  for (const byte of Buffer.from(str, 'utf8')) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const tlv = (id, value) => `${id}${String(value.length).padStart(2, '0')}${value}`;

// Nội dung chuyển khoản: không dấu, chỉ chữ số và chữ cái, tối đa 25 ký tự. Ví dụ "TT P101 T11 2026"
function transferContent(roomCode, period) {
  const raw = `TT ${roomCode} T${period.slice(5, 7)} ${period.slice(0, 4)}`;
  return raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^A-Za-z0-9 ]/g, '').slice(0, 25);
}

function buildVietQRPayload({ bin, account, amount, content }) {
  if (!/^\d{6}$/.test(String(bin))) throw new Error('Mã BIN ngân hàng phải có 6 chữ số');
  if (!/^[0-9A-Za-z]{4,19}$/.test(String(account))) throw new Error('Số tài khoản không hợp lệ');
  const merchant = tlv('00', 'A000000727') + tlv('01', tlv('00', String(bin)) + tlv('01', String(account))) + tlv('02', 'QRIBFTTA');
  let s = tlv('00', '01') + tlv('01', amount ? '12' : '11') + tlv('38', merchant) + tlv('53', '704');
  if (amount) s += tlv('54', String(Math.round(Number(amount))));
  s += tlv('58', 'VN');
  if (content) s += tlv('62', tlv('08', content));
  s += '6304';
  return s + crc16(s);
}

function vietQRImageUrl({ bin, account, accountName, amount, content }) {
  const q = new URLSearchParams({ amount: String(Math.round(Number(amount) || 0)), addInfo: content || '' });
  if (accountName) q.set('accountName', accountName);
  return `https://img.vietqr.io/image/${bin}-${account}-compact2.png?${q.toString()}`;
}

// Thông tin QR cho một hóa đơn; null nếu nhà trọ chưa nhập tài khoản nhận tiền
function invoiceQR(inv) {
  if (!inv.bank_bin || !inv.bank_account) return null;
  const content = transferContent(inv.room_code, inv.period);
  const data = { bin: inv.bank_bin, account: inv.bank_account, accountName: inv.bank_account_name, amount: inv.total, content };
  return {
    bank_name: BANKS[inv.bank_bin] || `Mã ngân hàng ${inv.bank_bin}`,
    account: inv.bank_account,
    account_name: inv.bank_account_name,
    amount: inv.total,
    content,
    payload: buildVietQRPayload(data),
    image_url: vietQRImageUrl(data),
  };
}

module.exports = { BANKS, crc16, transferContent, buildVietQRPayload, vietQRImageUrl, invoiceQR };

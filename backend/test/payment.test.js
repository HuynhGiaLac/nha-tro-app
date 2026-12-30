// Kiểm thử tự động Sprint 6: mã VietQR, nội dung email hóa đơn (không cần MySQL). Dữ liệu là dữ liệu giả.
const test = require('node:test');
const assert = require('node:assert/strict');
const { crc16, transferContent, buildVietQRPayload, vietQRImageUrl, invoiceQR } = require('../src/utils/vietqr');
const { buildInvoiceEmail } = require('../src/utils/notify');

// Đọc chuỗi EMVCo thành { mã: giá trị }
function parse(s) {
  const out = {};
  let i = 0;
  while (i < s.length) {
    const id = s.slice(i, i + 2);
    const len = Number(s.slice(i + 2, i + 4));
    out[id] = s.slice(i + 4, i + 4 + len);
    i += 4 + len;
  }
  return out;
}

const inv = {
  id: 9, period: '2026-11', room_code: 'P101', total: 3180000, due_date: '2026-12-05',
  bank_bin: '970436', bank_account: '0123456789', bank_account_name: 'NGUYEN VAN A',
};

test('CRC-16/CCITT-FALSE đúng giá trị chuẩn', () => {
  assert.equal(crc16('123456789'), '29B1');
});

test('Nội dung chuyển khoản không dấu, tối đa 25 ký tự', () => {
  assert.equal(transferContent('P101', '2026-11'), 'TT P101 T11 2026');
  assert.equal(transferContent('Phòng-Đặc biệt 12345678', '2026-11').length <= 25, true);
  assert.match(transferContent('Phòng Đ1', '2026-11'), /^[A-Za-z0-9 ]+$/);
});

test('Chuỗi VietQR có đủ trường, đúng số tiền, đúng CRC', () => {
  const s = buildVietQRPayload({ bin: '970436', account: '0123456789', amount: 3180000, content: 'TT P101 T11 2026' });
  const f = parse(s);
  assert.equal(f['00'], '01');
  assert.equal(f['01'], '12'); // QR động vì có số tiền
  assert.equal(f['53'], '704'); // VND
  assert.equal(f['54'], '3180000');
  assert.equal(f['58'], 'VN');
  const m = parse(f['38']);
  assert.equal(m['00'], 'A000000727');
  assert.equal(m['02'], 'QRIBFTTA');
  assert.deepEqual(parse(m['01']), { '00': '970436', '01': '0123456789' });
  assert.equal(parse(f['62'])['08'], 'TT P101 T11 2026');
  assert.equal(s.slice(-4), crc16(s.slice(0, -4)));
});

test('VietQR báo lỗi khi mã ngân hàng hoặc số tài khoản sai', () => {
  assert.throws(() => buildVietQRPayload({ bin: '123', account: '0123456789', amount: 1 }), /BIN/);
  assert.throws(() => buildVietQRPayload({ bin: '970436', account: '01-23', amount: 1 }), /tài khoản/);
});

test('Link ảnh QR có số tiền và nội dung', () => {
  const url = vietQRImageUrl({ bin: '970436', account: '0123456789', accountName: 'NGUYEN VAN A', amount: 3180000, content: 'TT P101 T11 2026' });
  assert.match(url, /^https:\/\/img\.vietqr\.io\/image\/970436-0123456789-compact2\.png\?/);
  const q = new URL(url).searchParams;
  assert.equal(q.get('amount'), '3180000');
  assert.equal(q.get('addInfo'), 'TT P101 T11 2026');
});

test('Hóa đơn: số tiền trong QR khớp tổng hóa đơn; chưa có tài khoản thì không có QR', () => {
  const qr = invoiceQR(inv);
  assert.equal(qr.amount, inv.total);
  assert.equal(parse(qr.payload)['54'], String(inv.total));
  assert.equal(qr.bank_name, 'Vietcombank');
  assert.equal(invoiceQR({ ...inv, bank_account: null }), null);
});

test('Email hóa đơn mới có tổng tiền, hạn, nội dung chuyển khoản, link', () => {
  const m = buildInvoiceEmail({ ...inv, tenant_name: 'Lê Thị B', house_name: 'Nhà trọ Minh An', transfer_content: 'TT P101 T11 2026' }, { appUrl: 'http://app' });
  assert.equal(m.subject, 'Hóa đơn tiền phòng tháng 11/2026 – phòng P101');
  assert.match(m.text, /3\.180\.000 đ/);
  assert.match(m.text, /05\/12\/2026/);
  assert.match(m.text, /TT P101 T11 2026/);
  assert.match(m.text, /http:\/\/app\/invoices\/9/);
});

test('Email nhắc hạn: phân biệt sắp đến hạn và quá hạn', () => {
  assert.match(buildInvoiceEmail({ ...inv, days_overdue: -1 }, { reminder: true }).subject, /^Nhắc hạn/);
  const over = buildInvoiceEmail({ ...inv, days_overdue: 3 }, { reminder: true });
  assert.match(over.subject, /^Quá hạn/);
  assert.match(over.text, /quá hạn 3 ngày/);
});

// [1.4.4.1] Kiểm thử bộ tính hóa đơn – đối chiếu với kết quả tính tay
// Chạy: npm test   (không cần MySQL, dùng node:test có sẵn trong Node.js 18+)
const test = require('node:test');
const assert = require('node:assert/strict');
const { calcInvoiceItems, dueDateFor, periodRange, shiftPeriod, isValidPeriod } = require('../src/utils/billing');

const PRICE = { electricity_price: 3500, water_price: 20000, water_mode: 'meter' };
const FEES = [
  { name: 'Rác', amount: 30000, unit: 'room' },
  { name: 'Wifi', amount: 50000, unit: 'room' },
  { name: 'Gửi xe máy', amount: 100000, unit: 'person' },
];

test('TC01 – Phòng 2 người, nước theo đồng hồ', () => {
  // Tính tay: phòng 2.500.000 + điện (1250-1120=130 kWh x 3.500 = 455.000)
  //   + nước (215-210=5 m³ x 20.000 = 100.000) + rác 30.000 + wifi 50.000 + xe 2 x 100.000 = 200.000
  //   = 3.335.000
  const { items, total } = calcInvoiceItems({
    rent: 2500000,
    reading: { electric_old: 1120, electric_new: 1250, water_old: 210, water_new: 215 },
    price: PRICE, fees: FEES, occupants: 2,
  });
  assert.equal(total, 3335000);
  assert.equal(items.find((i) => i.type === 'electric').amount, 455000);
  assert.equal(items.find((i) => i.type === 'water').amount, 100000);
  assert.equal(items.length, 6);
});

test('TC02 – Nước tính theo đầu người', () => {
  // Tính tay: 3.000.000 + điện 100 x 3.500 = 350.000 + nước 3 người x 60.000 = 180.000 = 3.530.000
  const { total, items } = calcInvoiceItems({
    rent: 3000000,
    reading: { electric_old: 500, electric_new: 600, water_old: 0, water_new: 0 },
    price: { electricity_price: 3500, water_price: 60000, water_mode: 'per_person' },
    fees: [], occupants: 3,
  });
  assert.equal(total, 3530000);
  assert.equal(items.find((i) => i.type === 'water').quantity, 3);
});

test('TC03 – Không dùng điện nước trong tháng', () => {
  const { total } = calcInvoiceItems({
    rent: 2000000,
    reading: { electric_old: 800, electric_new: 800, water_old: 50, water_new: 50 },
    price: PRICE, fees: [], occupants: 1,
  });
  assert.equal(total, 2000000);
});

test('TC04 – Phí theo người bị bỏ qua khi phòng không có ai ở', () => {
  const { items } = calcInvoiceItems({
    rent: 2000000,
    reading: { electric_old: 0, electric_new: 10, water_old: 0, water_new: 1 },
    price: PRICE, fees: FEES, occupants: 0,
  });
  assert.equal(items.some((i) => i.description.startsWith('Gửi xe máy')), false);
});

test('TC05 – Chỉ số điện mới nhỏ hơn chỉ số cũ thì báo lỗi', () => {
  assert.throws(() => calcInvoiceItems({
    rent: 2000000,
    reading: { electric_old: 900, electric_new: 850, water_old: 10, water_new: 12 },
    price: PRICE, fees: [], occupants: 1,
  }), /điện mới nhỏ hơn/);
});

test('TC06 – Chưa cấu hình đơn giá thì báo lỗi', () => {
  assert.throws(() => calcInvoiceItems({
    rent: 2000000, reading: { electric_old: 0, electric_new: 1, water_old: 0, water_new: 1 }, price: null,
  }), /đơn giá/);
});

test('TC07 – Hạn đóng tiền là ngày billing_day của tháng sau kỳ', () => {
  assert.equal(dueDateFor('2026-11', 5), '2026-12-05');
  assert.equal(dueDateFor('2026-12', 10), '2027-01-10');
  assert.equal(dueDateFor('2026-01', 31), '2026-02-28'); // tối đa ngày 28
});

test('TC08 – Xử lý kỳ (tháng) và ngày cuối tháng', () => {
  assert.deepEqual(periodRange('2028-02'), { start: '2028-02-01', end: '2028-02-29' }); // năm nhuận
  assert.equal(shiftPeriod('2027-01', -1), '2026-12');
  assert.equal(isValidPeriod('2026-13'), false);
  assert.equal(isValidPeriod('2026-11'), true);
});

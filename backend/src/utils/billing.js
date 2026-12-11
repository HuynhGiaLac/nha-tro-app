// [1.4.2.3] Bộ tính hóa đơn: tiền phòng, điện, nước, phí dịch vụ; lập hàng loạt cho mọi phòng
// Phần tính toán (calcInvoiceItems) là hàm thuần, không đụng CSDL, để kiểm thử đối chiếu tính tay.
const { HttpError } = require('./http');

const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const isValidPeriod = (p) => PERIOD_RE.test(String(p || ''));

const pad = (n) => String(n).padStart(2, '0');

// Ngày đầu và ngày cuối của kỳ 'YYYY-MM'
function periodRange(period) {
  const [y, m] = period.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { start: `${y}-${pad(m)}-01`, end: `${y}-${pad(m)}-${pad(last)}` };
}

// Kỳ liền trước / liền sau
function shiftPeriod(period, delta) {
  const [y, m] = period.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

// Hạn đóng tiền: ngày billing_day của tháng sau kỳ sử dụng (tối đa ngày 28)
function dueDateFor(period, billingDay = 5) {
  const next = shiftPeriod(period, 1);
  const day = Math.min(28, Math.max(1, Number(billingDay) || 5));
  return `${next}-${pad(day)}`;
}

/**
 * Tính các dòng hóa đơn của một phòng trong một kỳ.
 * @param {object} p
 * @param {number} p.rent        Giá thuê theo hợp đồng (VNĐ/tháng)
 * @param {object} p.reading     { electric_old, electric_new, water_old, water_new }
 * @param {object} p.price       { electricity_price, water_price, water_mode: 'meter' | 'per_person' }
 * @param {Array}  p.fees        [{ name, amount, unit: 'room' | 'person' }] - chỉ truyền phí đang áp dụng
 * @param {number} p.occupants   Số người đang ở trong phòng
 * @returns {{ items: Array, total: number }}
 */
function calcInvoiceItems({ rent, reading, price, fees = [], occupants = 0 }) {
  if (!Number.isInteger(rent) || rent < 0) throw new HttpError(400, 'Giá thuê không hợp lệ');
  if (!reading) throw new HttpError(400, 'Chưa có chỉ số điện nước của kỳ này');
  if (!price) throw new HttpError(400, 'Nhà trọ chưa cấu hình đơn giá điện nước');

  const items = [];
  const add = (type, description, quantity, unitPrice) => {
    items.push({ type, description, quantity, unit_price: unitPrice, amount: Math.round(quantity * unitPrice) });
  };

  add('rent', 'Tiền phòng', 1, rent);

  const kwh = reading.electric_new - reading.electric_old;
  if (kwh < 0) throw new HttpError(400, 'Chỉ số điện mới nhỏ hơn chỉ số cũ');
  add('electric', `Tiền điện (${reading.electric_old} → ${reading.electric_new}: ${kwh} kWh)`, kwh, price.electricity_price);

  if (price.water_mode === 'per_person') {
    if (occupants > 0) add('water', `Tiền nước (${occupants} người)`, occupants, price.water_price);
  } else {
    const m3 = reading.water_new - reading.water_old;
    if (m3 < 0) throw new HttpError(400, 'Chỉ số nước mới nhỏ hơn chỉ số cũ');
    add('water', `Tiền nước (${reading.water_old} → ${reading.water_new}: ${m3} m³)`, m3, price.water_price);
  }

  for (const fee of fees) {
    if (fee.unit === 'person') {
      if (occupants > 0) add('service', `${fee.name} (${occupants} người)`, occupants, fee.amount);
    } else {
      add('service', fee.name, 1, fee.amount);
    }
  }

  const total = items.reduce((s, i) => s + i.amount, 0);
  return { items, total };
}

// Đơn giá điện nước đang áp dụng cho kỳ (bản ghi có effective_from mới nhất <= cuối kỳ)
async function priceForPeriod(conn, houseId, period) {
  const { end } = periodRange(period);
  const [rows] = await conn.query(
    'SELECT * FROM utility_prices WHERE house_id = ? AND effective_from <= ? ORDER BY effective_from DESC, id DESC LIMIT 1',
    [houseId, end]
  );
  return rows[0] || null;
}

/**
 * Lập hóa đơn hàng loạt cho mọi phòng có hợp đồng đang hiệu lực trong kỳ.
 * Phòng đã có hóa đơn (chưa hủy) hoặc chưa nhập chỉ số sẽ được bỏ qua kèm lý do.
 * conn: kết nối mysql2 (nên đang trong transaction).
 */
async function generateInvoices(conn, { houseId, period, roomId = null, dueDate = null }) {
  if (!isValidPeriod(period)) throw new HttpError(400, 'Kỳ hóa đơn phải có dạng YYYY-MM');
  const price = await priceForPeriod(conn, houseId, period);
  if (!price) throw new HttpError(400, 'Nhà trọ chưa cấu hình đơn giá điện nước cho kỳ này (vào mục Đơn giá)');

  const [fees] = await conn.query('SELECT name, amount, unit FROM service_fees WHERE house_id = ? AND is_active = 1 ORDER BY id', [houseId]);
  const { end } = periodRange(period);

  const where = ['r.house_id = ?', "c.status = 'active'", 'c.start_date <= ?'];
  const params = [houseId, end];
  if (roomId) { where.push('r.id = ?'); params.push(roomId); }
  const [contracts] = await conn.query(
    `SELECT c.*, r.code AS room_code FROM contracts c JOIN rooms r ON r.id = c.room_id
     WHERE ${where.join(' AND ')} ORDER BY r.floor, r.code`,
    params
  );

  const created = [];
  const skipped = [];
  for (const c of contracts) {
    const [existing] = await conn.query('SELECT id, status FROM invoices WHERE room_id = ? AND period = ?', [c.room_id, period]);
    if (existing[0] && existing[0].status !== 'cancelled') {
      skipped.push({ room_code: c.room_code, reason: 'Đã có hóa đơn kỳ này' });
      continue;
    }
    const [readings] = await conn.query('SELECT * FROM meter_readings WHERE room_id = ? AND period = ?', [c.room_id, period]);
    if (!readings[0]) {
      skipped.push({ room_code: c.room_code, reason: 'Chưa nhập chỉ số điện nước' });
      continue;
    }
    const [[{ occupants }]] = await conn.query(
      'SELECT COUNT(*) AS occupants FROM tenants WHERE room_id = ? AND is_active = 1',
      [c.room_id]
    );

    const { items, total } = calcInvoiceItems({
      rent: c.rent, reading: readings[0], price, fees, occupants: Number(occupants),
    });

    // Hóa đơn đã hủy trước đó được thay bằng hóa đơn mới (khóa duy nhất phòng + kỳ)
    if (existing[0]) await conn.query('DELETE FROM invoices WHERE id = ?', [existing[0].id]);

    const [inv] = await conn.query(
      'INSERT INTO invoices (room_id, contract_id, period, total, due_date) VALUES (?, ?, ?, ?, ?)',
      [c.room_id, c.id, period, total, dueDate || dueDateFor(period, c.billing_day)]
    );
    await conn.query(
      'INSERT INTO invoice_items (invoice_id, type, description, quantity, unit_price, amount) VALUES ?',
      [items.map((i) => [inv.insertId, i.type, i.description, i.quantity, i.unit_price, i.amount])]
    );
    created.push({ id: inv.insertId, room_code: c.room_code, total });
  }
  return { period, created, skipped };
}

module.exports = {
  isValidPeriod, periodRange, shiftPeriod, dueDateFor, calcInvoiceItems, priceForPeriod, generateInvoices,
};

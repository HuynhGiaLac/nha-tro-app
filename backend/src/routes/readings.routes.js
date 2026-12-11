// [1.4.2.2] API ghi chỉ số điện nước theo phòng; cảnh báo chỉ số mới nhỏ hơn chỉ số cũ
const router = require('express').Router();
const pool = require('../config/db');
const { authenticate, authorize, assertHouseAccess } = require('../middleware/auth');
const { isValidPeriod } = require('../utils/billing');
const { HttpError, asyncHandler, requireFields } = require('../utils/http');

router.use(authenticate, authorize('admin', 'landlord'));

const isCount = (v) => Number.isInteger(Number(v)) && Number(v) >= 0 && String(v).trim() !== '';

// Bảng nhập chỉ số của một kỳ: mọi phòng đang hiện của nhà trọ,
// kèm chỉ số kỳ trước (gợi ý làm chỉ số cũ) và trạng thái hóa đơn của kỳ.
router.get('/', asyncHandler(async (req, res) => {
  requireFields(req.query, ['house_id', 'period']);
  const { house_id, period } = req.query;
  if (!isValidPeriod(period)) throw new HttpError(400, 'Kỳ phải có dạng YYYY-MM');
  await assertHouseAccess(req.user, house_id);

  const [rows] = await pool.query(
    `SELECT r.id AS room_id, r.code AS room_code, r.floor, r.status AS room_status,
       (SELECT COUNT(*) FROM contracts c WHERE c.room_id = r.id AND c.status = 'active') AS has_contract,
       (SELECT i.status FROM invoices i WHERE i.room_id = r.id AND i.period = ?) AS invoice_status,
       m.id AS reading_id, m.electric_old, m.electric_new, m.water_old, m.water_new, m.recorded_at,
       p.period AS prev_period, p.electric_new AS prev_electric, p.water_new AS prev_water
     FROM rooms r
     LEFT JOIN meter_readings m ON m.room_id = r.id AND m.period = ?
     LEFT JOIN meter_readings p ON p.room_id = r.id
       AND p.period = (SELECT MAX(x.period) FROM meter_readings x WHERE x.room_id = r.id AND x.period < ?)
     WHERE r.house_id = ? AND r.is_hidden = 0
     ORDER BY r.floor, r.code`,
    [period, period, period, house_id]
  );
  res.json({ period, data: rows });
}));

// Lưu chỉ số nhiều phòng một lần:
// { house_id, period, readings: [{ room_id, electric_old, electric_new, water_old, water_new }] }
// Chỉ số mới < chỉ số cũ => trả lỗi 400 kèm danh sách phòng sai, không lưu phòng nào.
router.put('/', asyncHandler(async (req, res) => {
  requireFields(req.body, ['house_id', 'period']);
  const { house_id, period, readings } = req.body;
  if (!isValidPeriod(period)) throw new HttpError(400, 'Kỳ phải có dạng YYYY-MM');
  if (!Array.isArray(readings) || !readings.length) throw new HttpError(400, 'Chưa có chỉ số nào để lưu');
  await assertHouseAccess(req.user, house_id);

  const roomIds = readings.map((r) => Number(r.room_id));
  const [rooms] = await pool.query('SELECT id, code, house_id FROM rooms WHERE id IN (?)', [roomIds]);
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const [invoices] = await pool.query(
    "SELECT room_id FROM invoices WHERE room_id IN (?) AND period = ? AND status <> 'cancelled'",
    [roomIds, period]
  );
  const invoiced = new Set(invoices.map((i) => i.room_id));

  const errors = [];
  for (const r of readings) {
    const room = roomMap.get(Number(r.room_id));
    const label = room ? `Phòng ${room.code}` : `Phòng #${r.room_id}`;
    if (!room || room.house_id !== Number(house_id)) { errors.push(`${label}: không thuộc nhà trọ này`); continue; }
    const fields = ['electric_old', 'electric_new', 'water_old', 'water_new'];
    if (!fields.every((f) => isCount(r[f]))) { errors.push(`${label}: chỉ số phải là số nguyên không âm`); continue; }
    if (Number(r.electric_new) < Number(r.electric_old)) {
      errors.push(`${label}: chỉ số điện mới (${r.electric_new}) nhỏ hơn chỉ số cũ (${r.electric_old})`);
    }
    if (Number(r.water_new) < Number(r.water_old)) {
      errors.push(`${label}: chỉ số nước mới (${r.water_new}) nhỏ hơn chỉ số cũ (${r.water_old})`);
    }
    if (invoiced.has(room.id)) errors.push(`${label}: đã lập hóa đơn kỳ này, hủy hóa đơn trước khi sửa chỉ số`);
  }
  if (errors.length) throw new HttpError(400, `Có ${errors.length} lỗi, chưa lưu chỉ số nào`, errors);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const r of readings) {
      await conn.query(
        `INSERT INTO meter_readings (room_id, period, electric_old, electric_new, water_old, water_new, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE electric_old = VALUES(electric_old), electric_new = VALUES(electric_new),
           water_old = VALUES(water_old), water_new = VALUES(water_new), recorded_by = VALUES(recorded_by), recorded_at = NOW()`,
        [r.room_id, period, Number(r.electric_old), Number(r.electric_new), Number(r.water_old), Number(r.water_new), req.user.id]
      );
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  res.json({ saved: readings.length, message: `Đã lưu chỉ số ${readings.length} phòng` });
}));

// Lịch sử chỉ số của một phòng (12 kỳ gần nhất)
router.get('/room/:roomId', asyncHandler(async (req, res) => {
  const [rooms] = await pool.query('SELECT id, house_id FROM rooms WHERE id = ?', [req.params.roomId]);
  if (!rooms[0]) throw new HttpError(404, 'Không tìm thấy phòng');
  await assertHouseAccess(req.user, rooms[0].house_id);
  const [rows] = await pool.query(
    `SELECT *, electric_new - electric_old AS electric_used, water_new - water_old AS water_used
     FROM meter_readings WHERE room_id = ? ORDER BY period DESC LIMIT 12`,
    [rooms[0].id]
  );
  res.json(rows);
}));

module.exports = router;

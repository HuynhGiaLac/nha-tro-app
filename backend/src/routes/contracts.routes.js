// [1.4.2.1] API hợp đồng thuê: tạo (tiền cọc, kỳ hạn, giá thuê), gia hạn, chấm dứt
// [1.4.2.5] Danh sách sắp hết hạn + gửi email nhắc chủ trọ (logic ở utils/contractReminder.js)
const router = require('express').Router();
const pool = require('../config/db');
const { authenticate, authorize, getManagedHouseIds, assertHouseAccess } = require('../middleware/auth');
const { houseScope } = require('./rooms.routes');
const { refreshRoomStatus } = require('../utils/rooms');
const { sendExpiringReminders } = require('../utils/contractReminder');
const { HttpError, asyncHandler, requireFields, paging } = require('../utils/http');

router.use(authenticate, authorize('admin', 'landlord'));

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const isMoney = (v) => Number.isInteger(Number(v)) && Number(v) >= 0;

const SELECT_CONTRACT = `
  SELECT c.*, DATEDIFF(c.end_date, CURDATE()) AS days_left,
    r.code AS room_code, r.house_id, h.name AS house_name,
    t.full_name AS tenant_name, t.phone AS tenant_phone
  FROM contracts c
  JOIN rooms r ON r.id = c.room_id
  JOIN houses h ON h.id = r.house_id
  JOIN tenants t ON t.id = c.tenant_id`;

async function loadContract(user, id) {
  const [rows] = await pool.query(`${SELECT_CONTRACT} WHERE c.id = ?`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Không tìm thấy hợp đồng');
  await assertHouseAccess(user, rows[0].house_id);
  return rows[0];
}

// Danh sách: ?status=active|ended|terminated|history|all &room_id= &q= &expiring_days= &house_id=
router.get('/', asyncHandler(async (req, res) => {
  const scope = await houseScope(req.user, 'r');
  const { page, limit, offset } = paging(req.query);
  const where = [scope.sql];
  const params = [...scope.params];
  const { status } = req.query;
  if (['active', 'ended', 'terminated'].includes(status)) { where.push('c.status = ?'); params.push(status); }
  if (status === 'history') where.push("c.status IN ('ended', 'terminated')");
  if (req.query.house_id) { where.push('r.house_id = ?'); params.push(req.query.house_id); }
  if (req.query.room_id) { where.push('c.room_id = ?'); params.push(req.query.room_id); }
  if (req.query.expiring_days) {
    where.push("c.status = 'active' AND c.end_date <= DATE_ADD(CURDATE(), INTERVAL ? DAY)");
    params.push(Number(req.query.expiring_days));
  }
  if (req.query.q) {
    where.push('(r.code LIKE ? OR t.full_name LIKE ? OR t.phone LIKE ?)');
    params.push(`%${req.query.q}%`, `%${req.query.q}%`, `%${req.query.q}%`);
  }
  const whereSql = where.join(' AND ');
  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM contracts c JOIN rooms r ON r.id = c.room_id JOIN tenants t ON t.id = c.tenant_id WHERE ${whereSql}`,
    params
  );
  const order = req.query.expiring_days ? 'c.end_date ASC' : "c.status = 'active' DESC, r.floor, r.code, c.start_date DESC";
  const [rows] = await pool.query(`${SELECT_CONTRACT} WHERE ${whereSql} ORDER BY ${order} LIMIT ? OFFSET ?`, [...params, limit, offset]);
  res.json({ data: rows, page, limit, total: Number(total) });
}));

// Gửi email nhắc ngay (không đợi lịch hằng ngày)
router.post('/remind-expiring', asyncHandler(async (req, res) => {
  const days = Number(req.body.days || 30);
  const houseIds = await getManagedHouseIds(req.user);
  const result = await sendExpiringReminders({ days, houseIds, force: true });
  res.json({ ...result, message: result.contracts ? `Đã gửi nhắc về ${result.contracts} hợp đồng` : 'Không có hợp đồng nào sắp hết hạn' });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  res.json(await loadContract(req.user, req.params.id));
}));

// Tạo hợp đồng mới cho phòng (mỗi phòng chỉ có 1 hợp đồng đang hiệu lực)
router.post('/', asyncHandler(async (req, res) => {
  requireFields(req.body, ['room_id', 'tenant_id', 'start_date', 'end_date']);
  const b = req.body;
  if (!isDate(b.start_date) || !isDate(b.end_date)) throw new HttpError(400, 'Ngày bắt đầu/kết thúc không hợp lệ');
  if (b.end_date <= b.start_date) throw new HttpError(400, 'Ngày kết thúc phải sau ngày bắt đầu');
  if (b.rent !== undefined && b.rent !== '' && (!isMoney(b.rent) || Number(b.rent) === 0)) throw new HttpError(400, 'Giá thuê phải là số nguyên dương (VNĐ)');
  if (b.deposit !== undefined && b.deposit !== '' && !isMoney(b.deposit)) throw new HttpError(400, 'Tiền cọc phải là số nguyên không âm (VNĐ)');
  const billingDay = Number(b.billing_day || 5);
  if (!Number.isInteger(billingDay) || billingDay < 1 || billingDay > 28) throw new HttpError(400, 'Hạn đóng tiền phải từ ngày 1 đến 28');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rooms] = await conn.query('SELECT * FROM rooms WHERE id = ? FOR UPDATE', [b.room_id]);
    const room = rooms[0];
    if (!room) throw new HttpError(404, 'Không tìm thấy phòng');
    await assertHouseAccess(req.user, room.house_id);
    if (room.is_hidden) throw new HttpError(400, 'Phòng đang bị ẩn');

    const [active] = await conn.query("SELECT id FROM contracts WHERE room_id = ? AND status = 'active'", [room.id]);
    if (active[0]) throw new HttpError(409, `Phòng ${room.code} đang có hợp đồng hiệu lực. Hãy kết thúc hợp đồng cũ trước.`);

    const [tenants] = await conn.query('SELECT * FROM tenants WHERE id = ?', [b.tenant_id]);
    const tenant = tenants[0];
    if (!tenant || !tenant.is_active) throw new HttpError(404, 'Không tìm thấy người thuê');
    if (tenant.house_id !== room.house_id) throw new HttpError(400, 'Người thuê không thuộc nhà trọ của phòng này');
    if (tenant.room_id && tenant.room_id !== room.id) throw new HttpError(400, 'Người thuê đang ở phòng khác. Hãy chuyển phòng ở mục Người thuê trước.');

    // Người thuê chưa có phòng thì xếp luôn vào phòng của hợp đồng
    if (!tenant.room_id) {
      const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM tenants WHERE room_id = ? AND is_active = 1', [room.id]);
      if (n >= room.max_occupants) throw new HttpError(400, `Phòng ${room.code} đã đủ ${room.max_occupants} người`);
      await conn.query('UPDATE tenants SET room_id = ? WHERE id = ?', [room.id, tenant.id]);
      await refreshRoomStatus(room.id, conn);
    }

    const rent = b.rent ? Number(b.rent) : room.base_rent;
    const deposit = b.deposit !== undefined && b.deposit !== '' ? Number(b.deposit) : rent;
    const [r] = await conn.query(
      'INSERT INTO contracts (room_id, tenant_id, start_date, end_date, rent, deposit, billing_day, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [room.id, tenant.id, b.start_date, b.end_date, rent, deposit, billingDay, b.note || null]
    );
    await conn.commit();
    res.status(201).json({ id: r.insertId });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

// Gia hạn: ngày kết thúc mới phải sau ngày kết thúc cũ; có thể đổi giá thuê từ kỳ sau
router.patch('/:id/extend', asyncHandler(async (req, res) => {
  const c = await loadContract(req.user, req.params.id);
  if (c.status !== 'active') throw new HttpError(400, 'Chỉ gia hạn được hợp đồng đang hiệu lực');
  requireFields(req.body, ['end_date']);
  if (!isDate(req.body.end_date)) throw new HttpError(400, 'Ngày kết thúc mới không hợp lệ');
  if (req.body.end_date <= c.end_date) throw new HttpError(400, 'Ngày kết thúc mới phải sau ngày kết thúc hiện tại');
  const rent = req.body.rent ? Number(req.body.rent) : c.rent;
  if (!Number.isInteger(rent) || rent <= 0) throw new HttpError(400, 'Giá thuê phải là số nguyên dương (VNĐ)');
  const note = [c.note, `Gia hạn đến ${req.body.end_date}${rent !== c.rent ? `, giá mới ${rent}` : ''}`].filter(Boolean).join('; ').slice(0, 255);
  await pool.query('UPDATE contracts SET end_date = ?, rent = ?, note = ? WHERE id = ?', [req.body.end_date, rent, note, c.id]);
  res.json({ message: 'Đã gia hạn hợp đồng' });
}));

// Kết thúc hợp đồng: status 'ended' (hết hạn bình thường) hoặc 'terminated' (chấm dứt trước hạn)
// move_out = true: đồng thời trả phòng cho mọi người đang ở
router.patch('/:id/terminate', asyncHandler(async (req, res) => {
  const c = await loadContract(req.user, req.params.id);
  if (c.status !== 'active') throw new HttpError(400, 'Hợp đồng đã kết thúc trước đó');
  const status = req.body.status === 'ended' ? 'ended' : 'terminated';
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const terminatedAt = req.body.terminated_at || today;
  if (!isDate(terminatedAt)) throw new HttpError(400, 'Ngày kết thúc không hợp lệ');
  if (terminatedAt < c.start_date) throw new HttpError(400, 'Ngày kết thúc không được trước ngày bắt đầu hợp đồng');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const note = [c.note, req.body.note].filter(Boolean).join('; ').slice(0, 255) || null;
    await conn.query('UPDATE contracts SET status = ?, terminated_at = ?, note = ? WHERE id = ?', [status, terminatedAt, note, c.id]);
    if (req.body.move_out) {
      await conn.query('UPDATE tenants SET room_id = NULL WHERE room_id = ? AND is_active = 1', [c.room_id]);
      await refreshRoomStatus(c.room_id, conn);
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  res.json({ message: status === 'ended' ? 'Đã kết thúc hợp đồng' : 'Đã chấm dứt hợp đồng trước hạn' });
}));

module.exports = router;

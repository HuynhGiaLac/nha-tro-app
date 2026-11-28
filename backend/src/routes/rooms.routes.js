// YC02 - Quản lý phòng: thêm, sửa, ẩn; tìm kiếm, lọc theo trạng thái
const router = require('express').Router();
const pool = require('../config/db');
const { authenticate, authorize, getManagedHouseIds, assertHouseAccess } = require('../middleware/auth');
const { HttpError, asyncHandler, requireFields, paging } = require('../utils/http');

router.use(authenticate, authorize('admin', 'landlord'));

// Tạo điều kiện WHERE giới hạn theo nhà trọ người dùng quản lý
async function houseScope(user, alias = 'r') {
  const ids = await getManagedHouseIds(user);
  if (ids === null) return { sql: '1=1', params: [], empty: false };
  if (!ids.length) return { sql: '1=0', params: [], empty: true };
  return { sql: `${alias}.house_id IN (?)`, params: [ids], empty: false };
}

async function loadRoom(user, id) {
  const [rows] = await pool.query('SELECT * FROM rooms WHERE id = ?', [id]);
  if (!rows[0]) throw new HttpError(404, 'Không tìm thấy phòng');
  await assertHouseAccess(user, rows[0].house_id);
  return rows[0];
}

function validateRoom(body) {
  requireFields(body, ['code', 'base_rent']);
  const rent = Number(body.base_rent);
  if (!Number.isInteger(rent) || rent <= 0) throw new HttpError(400, 'Giá thuê phải là số nguyên dương (VNĐ)');
  if (body.area_m2 !== undefined && body.area_m2 !== null && body.area_m2 !== '' && !(Number(body.area_m2) > 0)) {
    throw new HttpError(400, 'Diện tích phải lớn hơn 0');
  }
  if (body.max_occupants !== undefined && !(Number(body.max_occupants) >= 1)) {
    throw new HttpError(400, 'Số người tối đa phải từ 1 trở lên');
  }
}

// Thống kê nhanh cho trang tổng quan
router.get('/summary', asyncHandler(async (req, res) => {
  const scope = await houseScope(req.user);
  const [rows] = await pool.query(
    `SELECT COUNT(*) AS total,
       COALESCE(SUM(r.status = 'occupied'), 0) AS occupied,
       COALESCE(SUM(r.status = 'vacant'), 0) AS vacant
     FROM rooms r WHERE r.is_hidden = 0 AND ${scope.sql}`,
    scope.params
  );
  const tScope = await houseScope(req.user, 't');
  const [t] = await pool.query(
    `SELECT COUNT(*) AS tenants FROM tenants t WHERE t.is_active = 1 AND t.room_id IS NOT NULL AND ${tScope.sql}`,
    tScope.params
  );
  const s = rows[0];
  res.json({
    total: Number(s.total), occupied: Number(s.occupied), vacant: Number(s.vacant),
    occupancy_rate: s.total ? Math.round((s.occupied / s.total) * 1000) / 10 : 0,
    tenants: Number(t[0].tenants),
  });
}));

// Danh sách phòng: ?q=&status=vacant|occupied&floor=&house_id=&include_hidden=1&page=&limit=
router.get('/', asyncHandler(async (req, res) => {
  const scope = await houseScope(req.user);
  const { page, limit, offset } = paging(req.query);
  const where = [scope.sql];
  const params = [...scope.params];

  if (req.query.house_id) { where.push('r.house_id = ?'); params.push(req.query.house_id); }
  if (['vacant', 'occupied'].includes(req.query.status)) { where.push('r.status = ?'); params.push(req.query.status); }
  if (req.query.floor) { where.push('r.floor = ?'); params.push(req.query.floor); }
  if (req.query.include_hidden !== '1') where.push('r.is_hidden = 0');
  if (req.query.q) { where.push('(r.code LIKE ? OR r.note LIKE ?)'); params.push(`%${req.query.q}%`, `%${req.query.q}%`); }
  if (req.query.max_rent) { where.push('r.base_rent <= ?'); params.push(Number(req.query.max_rent)); }

  const whereSql = where.join(' AND ');
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM rooms r WHERE ${whereSql}`, params);
  const [rows] = await pool.query(
    `SELECT r.*, h.name AS house_name,
       (SELECT COUNT(*) FROM tenants t WHERE t.room_id = r.id AND t.is_active = 1) AS tenant_count
     FROM rooms r JOIN houses h ON h.id = r.house_id
     WHERE ${whereSql}
     ORDER BY r.house_id, r.floor, r.code
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  res.json({ data: rows, page, limit, total: Number(total) });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const room = await loadRoom(req.user, req.params.id);
  const [tenants] = await pool.query(
    'SELECT id, full_name, phone, email, temp_residence_registered FROM tenants WHERE room_id = ? AND is_active = 1',
    [room.id]
  );
  res.json({ ...room, tenants });
}));

router.post('/', asyncHandler(async (req, res) => {
  validateRoom(req.body);
  requireFields(req.body, ['house_id']);
  await assertHouseAccess(req.user, req.body.house_id);
  const { house_id, code, floor = 1, area_m2 = null, base_rent, max_occupants = 2, note = null } = req.body;
  const [r] = await pool.query(
    'INSERT INTO rooms (house_id, code, floor, area_m2, base_rent, max_occupants, note) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [house_id, String(code).trim(), floor, area_m2 || null, base_rent, max_occupants, note]
  );
  const [rows] = await pool.query('SELECT * FROM rooms WHERE id = ?', [r.insertId]);
  res.status(201).json(rows[0]);
}));

router.put('/:id', asyncHandler(async (req, res) => {
  const room = await loadRoom(req.user, req.params.id);
  validateRoom(req.body);
  const { code, floor = room.floor, area_m2 = room.area_m2, base_rent, max_occupants = room.max_occupants, note = room.note } = req.body;
  await pool.query(
    'UPDATE rooms SET code = ?, floor = ?, area_m2 = ?, base_rent = ?, max_occupants = ?, note = ? WHERE id = ?',
    [String(code).trim(), floor, area_m2 || null, base_rent, max_occupants, note, room.id]
  );
  const [rows] = await pool.query('SELECT * FROM rooms WHERE id = ?', [room.id]);
  res.json(rows[0]);
}));

// Ẩn/hiện phòng (không xóa để giữ lịch sử hóa đơn)
router.patch('/:id/visibility', asyncHandler(async (req, res) => {
  const room = await loadRoom(req.user, req.params.id);
  const hide = req.body.is_hidden ? 1 : 0;
  if (hide && room.status === 'occupied') throw new HttpError(400, 'Không thể ẩn phòng đang có người thuê');
  await pool.query('UPDATE rooms SET is_hidden = ? WHERE id = ?', [hide, room.id]);
  res.json({ id: room.id, is_hidden: hide });
}));

module.exports = router;
module.exports.houseScope = houseScope;

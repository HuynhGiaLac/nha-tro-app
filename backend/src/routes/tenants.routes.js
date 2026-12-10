// YC02 - Hồ sơ người thuê; cấp tài khoản người thuê; xếp/chuyển phòng
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { authenticate, authorize, assertHouseAccess } = require('../middleware/auth');
const { houseScope } = require('./rooms.routes');
const { refreshRoomStatus } = require('../utils/rooms');
const { HttpError, asyncHandler, requireFields, isEmail, isStrongPassword, paging } = require('../utils/http');

// Người thuê xem hồ sơ và phòng của chính mình
router.get('/me', authenticate, authorize('tenant'), asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT t.id, t.full_name, t.phone, t.email, t.room_id, r.code AS room_code, r.floor, r.area_m2, r.base_rent,
       h.name AS house_name, h.address AS house_address, u.full_name AS landlord_name, u.phone AS landlord_phone
     FROM tenants t
     JOIN houses h ON h.id = t.house_id
     JOIN users u ON u.id = h.owner_id
     LEFT JOIN rooms r ON r.id = t.room_id
     WHERE t.user_id = ?`,
    [req.user.id]
  );
  if (!rows[0]) throw new HttpError(404, 'Tài khoản chưa được gắn với hồ sơ người thuê');
  const [roommates] = rows[0].room_id
    ? await pool.query('SELECT full_name FROM tenants WHERE room_id = ? AND is_active = 1 AND id <> ?', [rows[0].room_id, rows[0].id])
    : [[]];
  // Sprint 4: hợp đồng đang hiệu lực của phòng
  const [contracts] = rows[0].room_id
    ? await pool.query(
      "SELECT id, start_date, end_date, rent, deposit, billing_day, DATEDIFF(end_date, CURDATE()) AS days_left FROM contracts WHERE room_id = ? AND status = 'active' LIMIT 1",
      [rows[0].room_id]
    )
    : [[]];
  res.json({ ...rows[0], roommates: roommates.map((r) => r.full_name), contract: contracts[0] || null });
}));

router.use(authenticate, authorize('admin', 'landlord'));

async function loadTenant(user, id) {
  const [rows] = await pool.query('SELECT * FROM tenants WHERE id = ?', [id]);
  if (!rows[0]) throw new HttpError(404, 'Không tìm thấy người thuê');
  await assertHouseAccess(user, rows[0].house_id);
  return rows[0];
}

// Kiểm tra phòng hợp lệ để xếp người thuê vào
async function checkRoomForTenant(conn, roomId, houseId, excludeTenantId = 0) {
  const [rooms] = await conn.query('SELECT * FROM rooms WHERE id = ?', [roomId]);
  const room = rooms[0];
  if (!room) throw new HttpError(404, 'Không tìm thấy phòng');
  if (room.house_id !== Number(houseId)) throw new HttpError(400, 'Phòng không thuộc nhà trọ của người thuê');
  if (room.is_hidden) throw new HttpError(400, 'Phòng đang bị ẩn');
  const [[{ n }]] = await conn.query(
    'SELECT COUNT(*) AS n FROM tenants WHERE room_id = ? AND is_active = 1 AND id <> ?',
    [roomId, excludeTenantId]
  );
  if (n >= room.max_occupants) throw new HttpError(400, `Phòng ${room.code} đã đủ ${room.max_occupants} người`);
  return room;
}

// Danh sách: ?q=&house_id=&room_id=&has_room=1|0&include_inactive=1
router.get('/', asyncHandler(async (req, res) => {
  const scope = await houseScope(req.user, 't');
  const { page, limit, offset } = paging(req.query);
  const where = [scope.sql];
  const params = [...scope.params];
  if (req.query.house_id) { where.push('t.house_id = ?'); params.push(req.query.house_id); }
  if (req.query.room_id) { where.push('t.room_id = ?'); params.push(req.query.room_id); }
  if (req.query.has_room === '1') where.push('t.room_id IS NOT NULL');
  if (req.query.has_room === '0') where.push('t.room_id IS NULL');
  if (req.query.include_inactive !== '1') where.push('t.is_active = 1');
  if (req.query.q) {
    where.push('(t.full_name LIKE ? OR t.phone LIKE ? OR t.email LIKE ?)');
    params.push(`%${req.query.q}%`, `%${req.query.q}%`, `%${req.query.q}%`);
  }
  const whereSql = where.join(' AND ');
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM tenants t WHERE ${whereSql}`, params);
  const [rows] = await pool.query(
    `SELECT t.*, r.code AS room_code, h.name AS house_name, u.email AS account_email
     FROM tenants t
     JOIN houses h ON h.id = t.house_id
     LEFT JOIN rooms r ON r.id = t.room_id
     LEFT JOIN users u ON u.id = t.user_id
     WHERE ${whereSql}
     ORDER BY r.code IS NULL, r.code, t.full_name
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  res.json({ data: rows, page, limit, total: Number(total) });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const t = await loadTenant(req.user, req.params.id);
  const [rooms] = t.room_id ? await pool.query('SELECT code FROM rooms WHERE id = ?', [t.room_id]) : [[]];
  const [users] = t.user_id ? await pool.query('SELECT email FROM users WHERE id = ?', [t.user_id]) : [[]];
  res.json({ ...t, room_code: rooms[0]?.code || null, account_email: users[0]?.email || null });
}));

// Thêm người thuê; tùy chọn cấp tài khoản đăng nhập (create_account + email + password)
router.post('/', asyncHandler(async (req, res) => {
  requireFields(req.body, ['full_name', 'house_id']);
  await assertHouseAccess(req.user, req.body.house_id);
  const b = req.body;
  if (b.email && !isEmail(b.email)) throw new HttpError(400, 'Email không hợp lệ');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (b.room_id) await checkRoomForTenant(conn, b.room_id, b.house_id);

    let userId = null;
    if (b.create_account) {
      if (!b.email) throw new HttpError(400, 'Cần email để cấp tài khoản');
      if (!isStrongPassword(b.password)) throw new HttpError(400, 'Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số');
      const [u] = await conn.query(
        'INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, "tenant")',
        [b.full_name.trim(), b.email.trim().toLowerCase(), b.phone || null, await bcrypt.hash(b.password, 10)]
      );
      userId = u.insertId;
    }

    const [r] = await conn.query(
      `INSERT INTO tenants (house_id, user_id, room_id, full_name, phone, email, id_number, date_of_birth, hometown, temp_residence_registered)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [b.house_id, userId, b.room_id || null, b.full_name.trim(), b.phone || null, b.email ? b.email.trim().toLowerCase() : null,
        b.id_number || null, b.date_of_birth || null, b.hometown || null, b.temp_residence_registered ? 1 : 0]
    );
    await refreshRoomStatus(b.room_id, conn);
    await conn.commit();
    res.status(201).json({ id: r.insertId, user_id: userId });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Email tài khoản đã được sử dụng');
    throw err;
  } finally {
    conn.release();
  }
}));

// Sửa thông tin hồ sơ (không đổi phòng ở đây)
router.put('/:id', asyncHandler(async (req, res) => {
  const t = await loadTenant(req.user, req.params.id);
  requireFields(req.body, ['full_name']);
  const b = req.body;
  if (b.email && !isEmail(b.email)) throw new HttpError(400, 'Email không hợp lệ');
  await pool.query(
    `UPDATE tenants SET full_name = ?, phone = ?, email = ?, id_number = ?, date_of_birth = ?, hometown = ?, temp_residence_registered = ?
     WHERE id = ?`,
    [b.full_name.trim(), b.phone || null, b.email ? b.email.trim().toLowerCase() : null, b.id_number || null,
      b.date_of_birth || null, b.hometown || null, b.temp_residence_registered ? 1 : 0, t.id]
  );
  res.json({ message: 'Đã cập nhật hồ sơ người thuê' });
}));

// Xếp/chuyển phòng hoặc trả phòng (room_id = null)
router.patch('/:id/room', asyncHandler(async (req, res) => {
  const t = await loadTenant(req.user, req.params.id);
  const newRoomId = req.body.room_id ? Number(req.body.room_id) : null;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (newRoomId) await checkRoomForTenant(conn, newRoomId, t.house_id, t.id);
    await conn.query('UPDATE tenants SET room_id = ? WHERE id = ?', [newRoomId, t.id]);
    await refreshRoomStatus(t.room_id, conn);
    await refreshRoomStatus(newRoomId, conn);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  res.json({ id: t.id, room_id: newRoomId });
}));

// Ngưng/kích hoạt hồ sơ (người thuê đã rời đi) - đồng thời khóa tài khoản
router.patch('/:id/status', asyncHandler(async (req, res) => {
  const t = await loadTenant(req.user, req.params.id);
  const active = req.body.is_active ? 1 : 0;
  await pool.query('UPDATE tenants SET is_active = ?, room_id = IF(? = 0, NULL, room_id) WHERE id = ?', [active, active, t.id]);
  if (t.user_id) await pool.query('UPDATE users SET is_active = ? WHERE id = ?', [active, t.user_id]);
  if (!active) await refreshRoomStatus(t.room_id);
  res.json({ id: t.id, is_active: active });
}));

// Cấp tài khoản cho người thuê đã có hồ sơ
router.post('/:id/account', asyncHandler(async (req, res) => {
  const t = await loadTenant(req.user, req.params.id);
  if (t.user_id) throw new HttpError(400, 'Người thuê đã có tài khoản');
  requireFields(req.body, ['email', 'password']);
  if (!isEmail(req.body.email)) throw new HttpError(400, 'Email không hợp lệ');
  if (!isStrongPassword(req.body.password)) throw new HttpError(400, 'Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số');
  const [u] = await pool.query(
    'INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, "tenant")',
    [t.full_name, req.body.email.trim().toLowerCase(), t.phone, await bcrypt.hash(req.body.password, 10)]
  );
  await pool.query('UPDATE tenants SET user_id = ? WHERE id = ?', [u.insertId, t.id]);
  res.status(201).json({ user_id: u.insertId });
}));

module.exports = router;

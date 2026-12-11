// [1.4.2.3] Hóa đơn tháng: lập hàng loạt, danh sách, chi tiết (để xem, in, xuất PDF), hủy
// Người thuê chỉ xem được hóa đơn của phòng mình.
const router = require('express').Router();
const pool = require('../config/db');
const { authenticate, authorize, assertHouseAccess } = require('../middleware/auth');
const { houseScope } = require('./rooms.routes');
const { generateInvoices, isValidPeriod } = require('../utils/billing');
const { HttpError, asyncHandler, requireFields, paging } = require('../utils/http');

router.use(authenticate);

const landlordOnly = authorize('admin', 'landlord');

const SELECT_INVOICE = `
  SELECT i.*, r.code AS room_code, r.floor, r.house_id,
    t.full_name AS tenant_name, t.phone AS tenant_phone
  FROM invoices i
  JOIN rooms r ON r.id = i.room_id
  LEFT JOIN contracts c ON c.id = i.contract_id
  LEFT JOIN tenants t ON t.id = c.tenant_id`;

// Hồ sơ người thuê của tài khoản đang đăng nhập
async function myTenant(userId) {
  const [rows] = await pool.query('SELECT id, room_id FROM tenants WHERE user_id = ?', [userId]);
  if (!rows[0]) throw new HttpError(404, 'Tài khoản chưa được gắn với hồ sơ người thuê');
  return rows[0];
}

// Người thuê: hóa đơn của phòng đang ở và hóa đơn của hợp đồng mình đứng tên
router.get('/me', authorize('tenant'), asyncHandler(async (req, res) => {
  const t = await myTenant(req.user.id);
  const [rows] = await pool.query(
    `${SELECT_INVOICE} WHERE i.status <> 'cancelled' AND (i.room_id = ? OR c.tenant_id = ?) ORDER BY i.period DESC LIMIT 24`,
    [t.room_id || 0, t.id]
  );
  res.json(rows);
}));

// Tổng hợp một kỳ cho trang tổng quan: ?period=YYYY-MM&house_id=
router.get('/summary', landlordOnly, asyncHandler(async (req, res) => {
  requireFields(req.query, ['period']);
  if (!isValidPeriod(req.query.period)) throw new HttpError(400, 'Kỳ phải có dạng YYYY-MM');
  const scope = await houseScope(req.user, 'r');
  const where = [scope.sql, 'i.period = ?', "i.status <> 'cancelled'"];
  const params = [...scope.params, req.query.period];
  if (req.query.house_id) { where.push('r.house_id = ?'); params.push(req.query.house_id); }
  const [[s]] = await pool.query(
    `SELECT COUNT(*) AS count, COALESCE(SUM(i.total), 0) AS total,
       COALESCE(SUM(IF(i.status = 'paid', i.total, 0)), 0) AS paid,
       COALESCE(SUM(IF(i.status <> 'paid', i.total, 0)), 0) AS unpaid,
       COALESCE(SUM(i.status <> 'paid'), 0) AS unpaid_count
     FROM invoices i JOIN rooms r ON r.id = i.room_id WHERE ${where.join(' AND ')}`,
    params
  );
  res.json({
    period: req.query.period, count: Number(s.count), total: Number(s.total),
    paid: Number(s.paid), unpaid: Number(s.unpaid), unpaid_count: Number(s.unpaid_count),
  });
}));

// Lập hóa đơn hàng loạt: { house_id, period, due_date?, room_id? }
router.post('/generate', landlordOnly, asyncHandler(async (req, res) => {
  requireFields(req.body, ['house_id', 'period']);
  await assertHouseAccess(req.user, req.body.house_id);
  if (req.body.due_date && !/^\d{4}-\d{2}-\d{2}$/.test(req.body.due_date)) throw new HttpError(400, 'Hạn đóng tiền không hợp lệ');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await generateInvoices(conn, {
      houseId: Number(req.body.house_id),
      period: req.body.period,
      roomId: req.body.room_id ? Number(req.body.room_id) : null,
      dueDate: req.body.due_date || null,
    });
    await conn.commit();
    res.status(201).json({
      ...result,
      message: `Đã lập ${result.created.length} hóa đơn${result.skipped.length ? `, bỏ qua ${result.skipped.length} phòng` : ''}`,
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}));

// Danh sách: ?period=&status=&house_id=&room_id=&q=
router.get('/', landlordOnly, asyncHandler(async (req, res) => {
  const scope = await houseScope(req.user, 'r');
  const { page, limit, offset } = paging(req.query);
  const where = [scope.sql];
  const params = [...scope.params];
  if (req.query.period) { where.push('i.period = ?'); params.push(req.query.period); }
  if (['unpaid', 'tenant_reported', 'paid', 'cancelled'].includes(req.query.status)) { where.push('i.status = ?'); params.push(req.query.status); }
  if (req.query.house_id) { where.push('r.house_id = ?'); params.push(req.query.house_id); }
  if (req.query.room_id) { where.push('i.room_id = ?'); params.push(req.query.room_id); }
  if (req.query.q) { where.push('(r.code LIKE ? OR t.full_name LIKE ?)'); params.push(`%${req.query.q}%`, `%${req.query.q}%`); }
  const whereSql = where.join(' AND ');
  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM invoices i JOIN rooms r ON r.id = i.room_id
     LEFT JOIN contracts c ON c.id = i.contract_id LEFT JOIN tenants t ON t.id = c.tenant_id WHERE ${whereSql}`,
    params
  );
  const [rows] = await pool.query(
    `${SELECT_INVOICE} WHERE ${whereSql} ORDER BY i.period DESC, r.floor, r.code LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  res.json({ data: rows, page, limit, total: Number(total) });
}));

// Chi tiết hóa đơn + các dòng + thông tin nhà trọ (dùng cho trang in / xuất PDF)
router.get('/:id', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT i.*, r.code AS room_code, r.floor, r.house_id,
       h.name AS house_name, h.address AS house_address,
       h.bank_bin, h.bank_account, h.bank_account_name,
       u.full_name AS landlord_name, u.phone AS landlord_phone,
       c.tenant_id, c.start_date AS contract_start, c.end_date AS contract_end,
       t.full_name AS tenant_name, t.phone AS tenant_phone
     FROM invoices i
     JOIN rooms r ON r.id = i.room_id
     JOIN houses h ON h.id = r.house_id
     JOIN users u ON u.id = h.owner_id
     LEFT JOIN contracts c ON c.id = i.contract_id
     LEFT JOIN tenants t ON t.id = c.tenant_id
     WHERE i.id = ?`,
    [req.params.id]
  );
  const inv = rows[0];
  if (!inv) throw new HttpError(404, 'Không tìm thấy hóa đơn');

  if (req.user.role === 'tenant') {
    const t = await myTenant(req.user.id);
    if (inv.status === 'cancelled' || (inv.room_id !== t.room_id && inv.tenant_id !== t.id)) {
      throw new HttpError(403, 'Bạn không có quyền xem hóa đơn này');
    }
  } else {
    await assertHouseAccess(req.user, inv.house_id);
  }

  const [items] = await pool.query('SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY id', [inv.id]);
  const [readings] = await pool.query('SELECT * FROM meter_readings WHERE room_id = ? AND period = ?', [inv.room_id, inv.period]);
  res.json({ ...inv, items: items.map((i) => ({ ...i, quantity: Number(i.quantity) })), reading: readings[0] || null });
}));

// Hủy hóa đơn chưa thanh toán (ví dụ nhập sai chỉ số) để sửa và lập lại
router.patch('/:id/cancel', landlordOnly, asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT i.*, r.house_id FROM invoices i JOIN rooms r ON r.id = i.room_id WHERE i.id = ?', [req.params.id]);
  const inv = rows[0];
  if (!inv) throw new HttpError(404, 'Không tìm thấy hóa đơn');
  await assertHouseAccess(req.user, inv.house_id);
  if (inv.status !== 'unpaid') throw new HttpError(400, 'Chỉ hủy được hóa đơn chưa thanh toán');
  await pool.query("UPDATE invoices SET status = 'cancelled' WHERE id = ?", [inv.id]);
  res.json({ id: inv.id, status: 'cancelled' });
}));

module.exports = router;

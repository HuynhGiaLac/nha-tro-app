// YC01 - Quản trị viên quản lý tài khoản và phân quyền
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');
const { HttpError, asyncHandler, requireFields, isEmail, isStrongPassword, paging } = require('../utils/http');

const ROLES = ['admin', 'landlord', 'tenant'];
router.use(authenticate, authorize('admin'));

router.get('/', asyncHandler(async (req, res) => {
  const { page, limit, offset } = paging(req.query);
  const where = ['1=1'];
  const params = [];
  if (ROLES.includes(req.query.role)) { where.push('role = ?'); params.push(req.query.role); }
  if (req.query.is_active === '0' || req.query.is_active === '1') { where.push('is_active = ?'); params.push(Number(req.query.is_active)); }
  if (req.query.q) { where.push('(full_name LIKE ? OR email LIKE ? OR phone LIKE ?)'); params.push(...Array(3).fill(`%${req.query.q}%`)); }
  const whereSql = where.join(' AND ');
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM users WHERE ${whereSql}`, params);
  const [rows] = await pool.query(
    `SELECT id, full_name, email, phone, role, is_active, created_at FROM users WHERE ${whereSql}
     ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  res.json({ data: rows, page, limit, total: Number(total) });
}));

router.post('/', asyncHandler(async (req, res) => {
  requireFields(req.body, ['full_name', 'email', 'password', 'role']);
  const { full_name, email, phone, password, role } = req.body;
  if (!ROLES.includes(role)) throw new HttpError(400, 'Vai trò không hợp lệ');
  if (!isEmail(email)) throw new HttpError(400, 'Email không hợp lệ');
  if (!isStrongPassword(password)) throw new HttpError(400, 'Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số');
  const [r] = await pool.query(
    'INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)',
    [full_name.trim(), email.trim().toLowerCase(), phone || null, await bcrypt.hash(password, 10), role]
  );
  res.status(201).json({ id: r.insertId });
}));

router.put('/:id', asyncHandler(async (req, res) => {
  requireFields(req.body, ['full_name', 'role']);
  const { full_name, phone, role, is_active } = req.body;
  if (!ROLES.includes(role)) throw new HttpError(400, 'Vai trò không hợp lệ');
  if (Number(req.params.id) === req.user.id && (role !== 'admin' || !is_active)) {
    throw new HttpError(400, 'Không thể tự hạ quyền hoặc khóa chính tài khoản của mình');
  }
  const [r] = await pool.query(
    'UPDATE users SET full_name = ?, phone = ?, role = ?, is_active = ? WHERE id = ?',
    [full_name.trim(), phone || null, role, is_active ? 1 : 0, req.params.id]
  );
  if (!r.affectedRows) throw new HttpError(404, 'Không tìm thấy tài khoản');
  res.json({ message: 'Đã cập nhật tài khoản' });
}));

router.put('/:id/password', asyncHandler(async (req, res) => {
  if (!isStrongPassword(req.body.password)) throw new HttpError(400, 'Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số');
  const [r] = await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [
    await bcrypt.hash(req.body.password, 10), req.params.id,
  ]);
  if (!r.affectedRows) throw new HttpError(404, 'Không tìm thấy tài khoản');
  res.json({ message: 'Đã đặt lại mật khẩu' });
}));

module.exports = router;

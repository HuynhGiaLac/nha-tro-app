// YC01 - Đăng ký, đăng nhập, quên mật khẩu, hồ sơ cá nhân
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');
const { sendMail } = require('../utils/mailer');
const { HttpError, asyncHandler, requireFields, isEmail, isStrongPassword } = require('../utils/http');

const signToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const publicUser = (u) => ({ id: u.id, full_name: u.full_name, email: u.email, phone: u.phone, role: u.role });

// Đăng ký: tạo tài khoản CHỦ TRỌ kèm nhà trọ đầu tiên.
// Người thuê không tự đăng ký; chủ trọ cấp tài khoản khi thêm hồ sơ người thuê.
router.post('/register', asyncHandler(async (req, res) => {
  const { full_name, email, phone, password, house_name, house_address } = req.body;
  requireFields(req.body, ['full_name', 'email', 'password', 'house_name']);
  if (!isEmail(email)) throw new HttpError(400, 'Email không hợp lệ');
  if (!isStrongPassword(password)) throw new HttpError(400, 'Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const hash = await bcrypt.hash(password, 10);
    const [r] = await conn.query(
      'INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, "landlord")',
      [full_name.trim(), email.trim().toLowerCase(), phone || null, hash]
    );
    await conn.query('INSERT INTO houses (owner_id, name, address) VALUES (?, ?, ?)', [
      r.insertId, house_name.trim(), house_address || null,
    ]);
    await conn.commit();
    const user = { id: r.insertId, full_name, email: email.toLowerCase(), phone, role: 'landlord' };
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Email đã được sử dụng');
    throw err;
  } finally {
    conn.release();
  }
}));

router.post('/login', asyncHandler(async (req, res) => {
  requireFields(req.body, ['email', 'password']);
  const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [String(req.body.email).trim().toLowerCase()]);
  const user = rows[0];
  // Cùng một thông báo cho sai email/sai mật khẩu để không lộ email nào tồn tại
  if (!user || !(await bcrypt.compare(req.body.password, user.password_hash))) {
    throw new HttpError(401, 'Email hoặc mật khẩu không đúng');
  }
  if (!user.is_active) throw new HttpError(403, 'Tài khoản đã bị khóa, liên hệ quản trị viên');
  res.json({ token: signToken(user), user: publicUser(user) });
}));

router.get('/me', authenticate, (req, res) => res.json(publicUser(req.user)));

router.put('/me', authenticate, asyncHandler(async (req, res) => {
  requireFields(req.body, ['full_name']);
  await pool.query('UPDATE users SET full_name = ?, phone = ? WHERE id = ?', [
    req.body.full_name.trim(), req.body.phone || null, req.user.id,
  ]);
  res.json({ ...publicUser(req.user), full_name: req.body.full_name.trim(), phone: req.body.phone || null });
}));

router.put('/change-password', authenticate, asyncHandler(async (req, res) => {
  requireFields(req.body, ['current_password', 'new_password']);
  const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!(await bcrypt.compare(req.body.current_password, rows[0].password_hash))) {
    throw new HttpError(400, 'Mật khẩu hiện tại không đúng');
  }
  if (!isStrongPassword(req.body.new_password)) throw new HttpError(400, 'Mật khẩu mới tối thiểu 8 ký tự, gồm cả chữ và số');
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(req.body.new_password, 10), req.user.id]);
  res.json({ message: 'Đã đổi mật khẩu' });
}));

// Quên mật khẩu: luôn trả cùng một thông báo, chỉ gửi mail nếu email tồn tại
router.post('/forgot-password', asyncHandler(async (req, res) => {
  requireFields(req.body, ['email']);
  const [rows] = await pool.query('SELECT id, full_name, email FROM users WHERE email = ? AND is_active = 1', [
    String(req.body.email).trim().toLowerCase(),
  ]);
  if (rows[0]) {
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    await pool.query('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 MINUTE))', [
      rows[0].id, tokenHash,
    ]);
    const link = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password?token=${token}`;
    await sendMail({
      to: rows[0].email,
      subject: 'Đặt lại mật khẩu - Ứng dụng quản lý nhà trọ',
      text: `Chào ${rows[0].full_name},\nBấm vào liên kết sau để đặt lại mật khẩu (hiệu lực 30 phút):\n${link}`,
      html: `<p>Chào ${rows[0].full_name},</p><p>Bấm vào liên kết sau để đặt lại mật khẩu (hiệu lực 30 phút):</p><p><a href="${link}">${link}</a></p>`,
    });
  }
  res.json({ message: 'Nếu email tồn tại, hệ thống đã gửi hướng dẫn đặt lại mật khẩu' });
}));

router.post('/reset-password', asyncHandler(async (req, res) => {
  requireFields(req.body, ['token', 'password']);
  if (!isStrongPassword(req.body.password)) throw new HttpError(400, 'Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số');
  const tokenHash = crypto.createHash('sha256').update(req.body.token).digest('hex');
  const [rows] = await pool.query(
    'SELECT id, user_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()',
    [tokenHash]
  );
  if (!rows[0]) throw new HttpError(400, 'Liên kết không hợp lệ hoặc đã hết hạn');
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(req.body.password, 10), rows[0].user_id]);
  await pool.query('UPDATE password_resets SET used_at = NOW() WHERE id = ?', [rows[0].id]);
  res.json({ message: 'Đã đặt lại mật khẩu, vui lòng đăng nhập' });
}));

module.exports = router;

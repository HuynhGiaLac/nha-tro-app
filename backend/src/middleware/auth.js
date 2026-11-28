const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { HttpError } = require('../utils/http');

// Xác thực JWT trong header Authorization: Bearer <token>
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new HttpError(401, 'Bạn chưa đăng nhập');

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      throw new HttpError(401, 'Phiên đăng nhập hết hạn hoặc không hợp lệ');
    }

    // Luôn đọc lại từ CSDL để tài khoản bị khóa/đổi vai trò có hiệu lực ngay
    const [rows] = await pool.query(
      'SELECT id, full_name, email, phone, role, is_active FROM users WHERE id = ?',
      [payload.id]
    );
    const user = rows[0];
    if (!user || !user.is_active) throw new HttpError(401, 'Tài khoản không tồn tại hoặc đã bị khóa');
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

// Chỉ cho phép các vai trò được liệt kê
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new HttpError(403, 'Bạn không có quyền thực hiện chức năng này'));
  }
  next();
};

// Danh sách id nhà trọ mà người dùng được quản lý (admin: null = tất cả)
async function getManagedHouseIds(user) {
  if (user.role === 'admin') return null;
  if (user.role === 'landlord') {
    const [rows] = await pool.query('SELECT id FROM houses WHERE owner_id = ?', [user.id]);
    return rows.map((r) => r.id);
  }
  return [];
}

// Ném lỗi 403 nếu người dùng không quản lý nhà trọ houseId
async function assertHouseAccess(user, houseId) {
  const ids = await getManagedHouseIds(user);
  if (ids === null) return;
  if (!ids.includes(Number(houseId))) throw new HttpError(403, 'Bạn không quản lý nhà trọ này');
}

module.exports = { authenticate, authorize, getManagedHouseIds, assertHouseAccess };

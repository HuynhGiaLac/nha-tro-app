// [1.4.2.4] API cấu hình đơn giá điện, nước và phí dịch vụ
// Đổi đơn giá không làm thay đổi hóa đơn đã lập (hóa đơn lưu đơn giá trong từng dòng).
const router = require('express').Router();
const pool = require('../config/db');
const { authenticate, authorize, assertHouseAccess } = require('../middleware/auth');
const { HttpError, asyncHandler, requireFields } = require('../utils/http');
const { answerCache } = require('../chatbot/cache');

router.use(authenticate, authorize('admin', 'landlord'));

// Sprint 5: đổi đơn giá, phí dịch vụ thì xóa câu trả lời chatbot đã lưu tạm
router.use((req, res, next) => {
  if (req.method !== 'GET') res.on('finish', () => { if (res.statusCode < 300) answerCache.clearAll(); });
  next();
});

const isPositiveInt = (v) => Number.isInteger(Number(v)) && Number(v) > 0;
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

async function loadFee(user, id) {
  const [rows] = await pool.query('SELECT * FROM service_fees WHERE id = ?', [id]);
  if (!rows[0]) throw new HttpError(404, 'Không tìm thấy phí dịch vụ');
  await assertHouseAccess(user, rows[0].house_id);
  return rows[0];
}

function validateFee(body) {
  requireFields(body, ['name', 'amount']);
  if (!isPositiveInt(body.amount)) throw new HttpError(400, 'Số tiền phải là số nguyên dương (VNĐ)');
  if (body.unit && !['room', 'person'].includes(body.unit)) throw new HttpError(400, 'Đơn vị tính phải là "room" hoặc "person"');
}

// Đơn giá hiện hành, lịch sử đơn giá và danh sách phí dịch vụ của một nhà trọ
router.get('/', asyncHandler(async (req, res) => {
  requireFields(req.query, ['house_id']);
  await assertHouseAccess(req.user, req.query.house_id);
  const [history] = await pool.query(
    'SELECT * FROM utility_prices WHERE house_id = ? ORDER BY effective_from DESC, id DESC',
    [req.query.house_id]
  );
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const current = history.find((p) => p.effective_from <= today) || null;
  const [fees] = await pool.query('SELECT * FROM service_fees WHERE house_id = ? ORDER BY is_active DESC, id', [req.query.house_id]);
  res.json({ current, history, fees });
}));

// Thêm đơn giá mới có hiệu lực từ một ngày (cùng ngày hiệu lực thì cập nhật)
router.post('/utility', asyncHandler(async (req, res) => {
  requireFields(req.body, ['house_id', 'electricity_price', 'water_price', 'effective_from']);
  await assertHouseAccess(req.user, req.body.house_id);
  const { house_id, electricity_price, water_price, water_mode = 'meter', effective_from } = req.body;
  if (!isPositiveInt(electricity_price)) throw new HttpError(400, 'Giá điện phải là số nguyên dương (VNĐ/kWh)');
  if (!isPositiveInt(water_price)) throw new HttpError(400, 'Giá nước phải là số nguyên dương');
  if (!['meter', 'per_person'].includes(water_mode)) throw new HttpError(400, 'Cách tính nước phải là "meter" hoặc "per_person"');
  if (!isDate(effective_from)) throw new HttpError(400, 'Ngày hiệu lực không hợp lệ');

  const [same] = await pool.query('SELECT id FROM utility_prices WHERE house_id = ? AND effective_from = ?', [house_id, effective_from]);
  if (same[0]) {
    await pool.query(
      'UPDATE utility_prices SET electricity_price = ?, water_price = ?, water_mode = ? WHERE id = ?',
      [Number(electricity_price), Number(water_price), water_mode, same[0].id]
    );
    return res.json({ id: same[0].id, message: 'Đã cập nhật đơn giá cùng ngày hiệu lực' });
  }
  const [r] = await pool.query(
    'INSERT INTO utility_prices (house_id, electricity_price, water_price, water_mode, effective_from) VALUES (?, ?, ?, ?, ?)',
    [house_id, Number(electricity_price), Number(water_price), water_mode, effective_from]
  );
  res.status(201).json({ id: r.insertId, message: 'Đã thêm đơn giá mới' });
}));

router.post('/fees', asyncHandler(async (req, res) => {
  requireFields(req.body, ['house_id']);
  validateFee(req.body);
  await assertHouseAccess(req.user, req.body.house_id);
  const [r] = await pool.query(
    'INSERT INTO service_fees (house_id, name, amount, unit) VALUES (?, ?, ?, ?)',
    [req.body.house_id, req.body.name.trim(), Number(req.body.amount), req.body.unit || 'room']
  );
  res.status(201).json({ id: r.insertId });
}));

router.put('/fees/:id', asyncHandler(async (req, res) => {
  const fee = await loadFee(req.user, req.params.id);
  validateFee(req.body);
  await pool.query('UPDATE service_fees SET name = ?, amount = ?, unit = ? WHERE id = ?', [
    req.body.name.trim(), Number(req.body.amount), req.body.unit || fee.unit, fee.id,
  ]);
  res.json({ message: 'Đã cập nhật phí dịch vụ' });
}));

// Ngưng/áp dụng lại phí (không xóa để giữ lịch sử)
router.patch('/fees/:id/active', asyncHandler(async (req, res) => {
  const fee = await loadFee(req.user, req.params.id);
  const active = req.body.is_active ? 1 : 0;
  await pool.query('UPDATE service_fees SET is_active = ? WHERE id = ?', [active, fee.id]);
  res.json({ id: fee.id, is_active: active });
}));

module.exports = router;

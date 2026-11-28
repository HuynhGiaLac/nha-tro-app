// Nhà trọ của chủ trọ (dùng cho bộ chọn nhà trọ ở giao diện)
const router = require('express').Router();
const pool = require('../config/db');
const { authenticate, authorize, assertHouseAccess } = require('../middleware/auth');
const { asyncHandler, requireFields } = require('../utils/http');

router.use(authenticate, authorize('admin', 'landlord'));

router.get('/', asyncHandler(async (req, res) => {
  const sql = `SELECT h.*, u.full_name AS owner_name,
      (SELECT COUNT(*) FROM rooms r WHERE r.house_id = h.id AND r.is_hidden = 0) AS room_count
    FROM houses h JOIN users u ON u.id = h.owner_id
    ${req.user.role === 'admin' ? '' : 'WHERE h.owner_id = ?'} ORDER BY h.id`;
  const [rows] = await pool.query(sql, req.user.role === 'admin' ? [] : [req.user.id]);
  res.json(rows);
}));

router.post('/', authorize('landlord'), asyncHandler(async (req, res) => {
  requireFields(req.body, ['name']);
  const [r] = await pool.query('INSERT INTO houses (owner_id, name, address) VALUES (?, ?, ?)', [
    req.user.id, req.body.name.trim(), req.body.address || null,
  ]);
  res.status(201).json({ id: r.insertId, owner_id: req.user.id, name: req.body.name.trim(), address: req.body.address || null });
}));

router.put('/:id', asyncHandler(async (req, res) => {
  await assertHouseAccess(req.user, req.params.id);
  requireFields(req.body, ['name']);
  const { name, address, bank_bin, bank_account, bank_account_name } = req.body;
  await pool.query(
    'UPDATE houses SET name = ?, address = ?, bank_bin = ?, bank_account = ?, bank_account_name = ? WHERE id = ?',
    [name.trim(), address || null, bank_bin || null, bank_account || null, bank_account_name || null, req.params.id]
  );
  res.json({ message: 'Đã cập nhật nhà trọ' });
}));

module.exports = router;

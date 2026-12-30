// [1.6.3.1] Báo sự cố: người thuê gửi, chủ trọ cập nhật trạng thái
//   POST  /api/incidents          người thuê: { category, description }
//   GET   /api/incidents/me       người thuê: sự cố phòng mình
//   GET   /api/incidents          chủ trọ: ?status=new|in_progress|done&house_id=
//   PATCH /api/incidents/:id      chủ trọ: { status, landlord_note? }
const router = require('express').Router();
const pool = require('../config/db');
const { authenticate, authorize, assertHouseAccess } = require('../middleware/auth');
const { houseScope } = require('./rooms.routes');
const { HttpError, asyncHandler, requireFields } = require('../utils/http');
const { notifyInApp } = require('../utils/notify');

router.use(authenticate);

const CATEGORIES = { electric: 'Điện', water: 'Nước', equipment: 'Thiết bị', other: 'Khác' };
const STATUS = { new: 'Mới', in_progress: 'Đang xử lý', done: 'Đã xong' };

router.post('/', authorize('tenant'), asyncHandler(async (req, res) => {
  requireFields(req.body, ['description']);
  const description = String(req.body.description).trim();
  if (description.length < 5) throw new HttpError(400, 'Mô tả sự cố quá ngắn');
  if (description.length > 1000) throw new HttpError(400, 'Mô tả tối đa 1000 ký tự');
  const category = CATEGORIES[req.body.category] ? req.body.category : 'other';
  const [rows] = await pool.query(
    `SELECT t.room_id, r.code AS room_code, h.owner_id FROM tenants t
     JOIN rooms r ON r.id = t.room_id JOIN houses h ON h.id = r.house_id WHERE t.user_id = ?`,
    [req.user.id]
  );
  if (!rows[0]) throw new HttpError(400, 'Bạn chưa được xếp phòng nên chưa báo sự cố được');
  const [r] = await pool.query('INSERT INTO incidents (room_id, reported_by, category, description) VALUES (?, ?, ?, ?)',
    [rows[0].room_id, req.user.id, category, description]);
  await notifyInApp(rows[0].owner_id, `Sự cố mới phòng ${rows[0].room_code}: ${CATEGORIES[category]}`, description.slice(0, 200));
  res.status(201).json({ id: r.insertId, message: 'Đã gửi sự cố cho chủ trọ' });
}));

router.get('/me', authorize('tenant'), asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT i.*, r.code AS room_code FROM incidents i JOIN rooms r ON r.id = i.room_id
     WHERE i.room_id = (SELECT room_id FROM tenants WHERE user_id = ?) OR i.reported_by = ?
     ORDER BY i.id DESC LIMIT 50`,
    [req.user.id, req.user.id]
  );
  res.json(rows);
}));

router.get('/', authorize('admin', 'landlord'), asyncHandler(async (req, res) => {
  const scope = await houseScope(req.user, 'r');
  const where = [scope.sql];
  const params = [...scope.params];
  if (STATUS[req.query.status]) { where.push('i.status = ?'); params.push(req.query.status); }
  if (req.query.house_id) { where.push('r.house_id = ?'); params.push(req.query.house_id); }
  const [rows] = await pool.query(
    `SELECT i.*, r.code AS room_code, r.house_id, u.full_name AS reporter_name
     FROM incidents i JOIN rooms r ON r.id = i.room_id JOIN users u ON u.id = i.reported_by
     WHERE ${where.join(' AND ')}
     ORDER BY FIELD(i.status, 'new', 'in_progress', 'done'), i.id DESC LIMIT 200`,
    params
  );
  res.json(rows);
}));

router.patch('/:id', authorize('admin', 'landlord'), asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT i.*, r.house_id, r.code AS room_code FROM incidents i JOIN rooms r ON r.id = i.room_id WHERE i.id = ?', [req.params.id]);
  const inc = rows[0];
  if (!inc) throw new HttpError(404, 'Không tìm thấy sự cố');
  await assertHouseAccess(req.user, inc.house_id);
  if (!STATUS[req.body.status]) throw new HttpError(400, 'Trạng thái không hợp lệ');
  const noteText = req.body.landlord_note !== undefined ? String(req.body.landlord_note || '').trim().slice(0, 255) || null : inc.landlord_note;
  await pool.query('UPDATE incidents SET status = ?, landlord_note = ? WHERE id = ?', [req.body.status, noteText, inc.id]);
  if (req.body.status !== inc.status) {
    await notifyInApp(inc.reported_by, `Sự cố phòng ${inc.room_code}: ${STATUS[req.body.status]}`, noteText || CATEGORIES[inc.category]);
  }
  res.json({ id: inc.id, status: req.body.status, message: 'Đã cập nhật sự cố' });
}));

module.exports = router;

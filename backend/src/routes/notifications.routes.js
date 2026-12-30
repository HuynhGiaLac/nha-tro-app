// Sprint 6: thông báo trong ứng dụng (chuông thông báo) và nhật ký email
//   GET   /api/notifications/me          thông báo trong ứng dụng của tài khoản đang đăng nhập
//   PATCH /api/notifications/:id/read    đánh dấu đã đọc (id = 'all' để đọc hết)
//   GET   /api/notifications/log         chủ trọ: nhật ký email hóa đơn đã gửi
const router = require('express').Router();
const pool = require('../config/db');
const { authenticate, authorize, getManagedHouseIds } = require('../middleware/auth');
const { asyncHandler } = require('../utils/http');

router.use(authenticate);

router.get('/me', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT id, invoice_id, title, body, status, created_at FROM notifications
     WHERE user_id = ? AND channel = 'in_app' ORDER BY id DESC LIMIT 30`,
    [req.user.id]
  );
  const [[{ unread }]] = await pool.query(
    "SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND channel = 'in_app' AND status <> 'read'", [req.user.id]
  );
  res.json({ unread: Number(unread), items: rows });
}));

router.patch('/:id/read', asyncHandler(async (req, res) => {
  if (req.params.id === 'all') {
    await pool.query("UPDATE notifications SET status = 'read' WHERE user_id = ? AND channel = 'in_app'", [req.user.id]);
  } else {
    await pool.query("UPDATE notifications SET status = 'read' WHERE id = ? AND user_id = ?", [req.params.id, req.user.id]);
  }
  res.json({ message: 'Đã đọc' });
}));

router.get('/log', authorize('admin', 'landlord'), asyncHandler(async (req, res) => {
  const ids = await getManagedHouseIds(req.user);
  if (ids && !ids.length) return res.json([]);
  const [rows] = await pool.query(
    `SELECT n.id, n.invoice_id, n.title, n.status, n.sent_at, n.created_at, r.code AS room_code, i.period
     FROM notifications n JOIN invoices i ON i.id = n.invoice_id JOIN rooms r ON r.id = i.room_id
     WHERE n.channel = 'email' ${ids ? 'AND r.house_id IN (?)' : ''}
     ORDER BY n.id DESC LIMIT 100`,
    ids ? [ids] : []
  );
  res.json(rows);
}));

module.exports = router;

// Sprint 6 – Thanh toán hóa đơn (gắn vào /api/invoices)
// [1.6.2.1] Người thuê báo đã trả, chủ trọ xác nhận đã thu (hoặc từ chối nếu chưa nhận được tiền)
// [1.6.1.1] Chủ trọ gửi thông báo hóa đơn qua email + trong ứng dụng
//   POST /api/invoices/:id/report-paid    người thuê: { method?, note? }
//   POST /api/invoices/:id/confirm        chủ trọ:    { method?, note? }  -> Đã thanh toán
//   POST /api/invoices/:id/reject-report  chủ trọ:    { note }            -> trở lại Chưa thanh toán
//   POST /api/invoices/:id/notify         chủ trọ: gửi lại thông báo một hóa đơn
//   POST /api/invoices/notify             chủ trọ: { house_id, period } gửi cả kỳ
const router = require('express').Router();
const pool = require('../config/db');
const { authenticate, authorize, assertHouseAccess } = require('../middleware/auth');
const { HttpError, asyncHandler, requireFields } = require('../utils/http');
const { notifyInApp, sendInvoiceNotice } = require('../utils/notify');

router.use(authenticate);
const landlordOnly = authorize('admin', 'landlord');
const METHODS = ['cash', 'transfer', 'vietqr'];
const money = (v) => `${Number(v || 0).toLocaleString('vi-VN')} đ`;
const period = (p) => `${p.slice(5, 7)}/${p.slice(0, 4)}`;

async function loadInvoice(id) {
  const [rows] = await pool.query(
    `SELECT i.*, r.code AS room_code, r.house_id, h.owner_id, c.tenant_id, t.user_id AS tenant_user_id
     FROM invoices i
     JOIN rooms r ON r.id = i.room_id
     JOIN houses h ON h.id = r.house_id
     LEFT JOIN contracts c ON c.id = i.contract_id
     LEFT JOIN tenants t ON t.id = c.tenant_id
     WHERE i.id = ?`,
    [id]
  );
  if (!rows[0]) throw new HttpError(404, 'Không tìm thấy hóa đơn');
  return rows[0];
}

const note = (v) => (v ? String(v).trim().slice(0, 255) : null);

// Người thuê báo đã chuyển khoản
router.post('/:id/report-paid', authorize('tenant'), asyncHandler(async (req, res) => {
  const inv = await loadInvoice(req.params.id);
  const [me] = await pool.query('SELECT id, room_id FROM tenants WHERE user_id = ?', [req.user.id]);
  if (!me[0] || (inv.room_id !== me[0].room_id && inv.tenant_id !== me[0].id)) throw new HttpError(403, 'Bạn không có quyền với hóa đơn này');
  if (inv.status !== 'unpaid') throw new HttpError(400, inv.status === 'paid' ? 'Hóa đơn đã thanh toán' : 'Hóa đơn đang chờ chủ trọ xác nhận');
  const method = METHODS.includes(req.body.method) ? req.body.method : 'vietqr';

  await pool.query(
    'INSERT INTO payments (invoice_id, amount, method, reported_by_tenant_at, note) VALUES (?, ?, ?, NOW(), ?)',
    [inv.id, inv.total, method, note(req.body.note)]
  );
  await pool.query("UPDATE invoices SET status = 'tenant_reported' WHERE id = ?", [inv.id]);
  await notifyInApp(inv.owner_id, `Phòng ${inv.room_code} báo đã thanh toán tháng ${period(inv.period)}`,
    `${money(inv.total)}. Kiểm tra tài khoản rồi xác nhận ở mục Công nợ.`, inv.id);
  res.json({ id: inv.id, status: 'tenant_reported', message: 'Đã báo chủ trọ. Hóa đơn sẽ chuyển "Đã thanh toán" sau khi chủ trọ xác nhận.' });
}));

// Chủ trọ xác nhận đã thu tiền (từ trạng thái chờ xác nhận, hoặc thu tiền mặt trực tiếp)
router.post('/:id/confirm', landlordOnly, asyncHandler(async (req, res) => {
  const inv = await loadInvoice(req.params.id);
  await assertHouseAccess(req.user, inv.house_id);
  if (!['unpaid', 'tenant_reported'].includes(inv.status)) throw new HttpError(400, 'Hóa đơn không ở trạng thái chờ thu tiền');
  const method = METHODS.includes(req.body.method) ? req.body.method : null;

  const [pending] = await pool.query(
    'SELECT id FROM payments WHERE invoice_id = ? AND confirmed_at IS NULL ORDER BY id DESC LIMIT 1', [inv.id]
  );
  if (pending[0]) {
    await pool.query(
      'UPDATE payments SET confirmed_by = ?, confirmed_at = NOW(), method = COALESCE(?, method), note = COALESCE(?, note) WHERE id = ?',
      [req.user.id, method, note(req.body.note), pending[0].id]
    );
  } else {
    await pool.query(
      'INSERT INTO payments (invoice_id, amount, method, confirmed_by, confirmed_at, note) VALUES (?, ?, ?, ?, NOW(), ?)',
      [inv.id, inv.total, method || 'cash', req.user.id, note(req.body.note)]
    );
  }
  await pool.query("UPDATE invoices SET status = 'paid', paid_at = NOW() WHERE id = ?", [inv.id]);
  await notifyInApp(inv.tenant_user_id, `Đã xác nhận thanh toán tháng ${period(inv.period)}`,
    `Chủ trọ đã nhận ${money(inv.total)} cho phòng ${inv.room_code}. Cảm ơn bạn!`, inv.id);
  res.json({ id: inv.id, status: 'paid', message: 'Đã xác nhận thanh toán' });
}));

// Chủ trọ từ chối: chưa nhận được tiền
router.post('/:id/reject-report', landlordOnly, asyncHandler(async (req, res) => {
  requireFields(req.body, ['note']);
  const inv = await loadInvoice(req.params.id);
  await assertHouseAccess(req.user, inv.house_id);
  if (inv.status !== 'tenant_reported') throw new HttpError(400, 'Hóa đơn không ở trạng thái chờ xác nhận');
  await pool.query(
    "DELETE FROM payments WHERE invoice_id = ? AND confirmed_at IS NULL", [inv.id]
  );
  await pool.query("UPDATE invoices SET status = 'unpaid' WHERE id = ?", [inv.id]);
  await notifyInApp(inv.tenant_user_id, `Chủ trọ chưa nhận được tiền tháng ${period(inv.period)}`,
    `Lý do: ${note(req.body.note)}. Vui lòng kiểm tra lại giao dịch hoặc liên hệ chủ trọ.`, inv.id);
  res.json({ id: inv.id, status: 'unpaid', message: 'Đã báo người thuê kiểm tra lại' });
}));

router.post('/:id/notify', landlordOnly, asyncHandler(async (req, res) => {
  const inv = await loadInvoice(req.params.id);
  await assertHouseAccess(req.user, inv.house_id);
  if (['paid', 'cancelled'].includes(inv.status)) throw new HttpError(400, 'Hóa đơn đã thanh toán hoặc đã hủy');
  const r = await sendInvoiceNotice(inv.id, { reminder: Boolean(req.body.reminder) });
  res.json({ ...r, message: r.email === 'skipped' && !r.in_app ? 'Người thuê chưa có email và tài khoản, không gửi được' : 'Đã gửi thông báo' });
}));

router.post('/notify', landlordOnly, asyncHandler(async (req, res) => {
  requireFields(req.body, ['house_id', 'period']);
  await assertHouseAccess(req.user, req.body.house_id);
  const [rows] = await pool.query(
    "SELECT i.id FROM invoices i JOIN rooms r ON r.id = i.room_id WHERE r.house_id = ? AND i.period = ? AND i.status IN ('unpaid','tenant_reported')",
    [req.body.house_id, req.body.period]
  );
  const results = [];
  for (const { id } of rows) results.push(await sendInvoiceNotice(id));
  const sent = results.filter((r) => r.email === 'sent' || r.in_app).length;
  res.json({ results, message: `Đã gửi thông báo ${sent}/${rows.length} hóa đơn` });
}));

module.exports = router;

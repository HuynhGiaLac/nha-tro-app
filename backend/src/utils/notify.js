// [1.6.1.1] Gửi thông báo hóa đơn đến người thuê (email + trong ứng dụng) và ghi nhật ký vào bảng notifications.
// Chưa cấu hình SMTP thì email được in ra console (xem utils/mailer.js) và vẫn ghi nhật ký với trạng thái "sent".
const pool = require('../config/db');
const { sendMail } = require('./mailer');
const { transferContent } = require('./vietqr');

const money = (v) => `${Number(v || 0).toLocaleString('vi-VN')} đ`;
const vnDate = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '');
const period = (p) => `${p.slice(5, 7)}/${p.slice(0, 4)}`;

// Thông báo trong ứng dụng (chuông thông báo)
async function notifyInApp(userId, title, body, invoiceId = null) {
  if (!userId) return null;
  const [r] = await pool.query(
    "INSERT INTO notifications (user_id, invoice_id, channel, title, body, status, sent_at) VALUES (?, ?, 'in_app', ?, ?, 'sent', NOW())",
    [userId, invoiceId, title, body]
  );
  return r.insertId;
}

// Nội dung email hóa đơn (hàm thuần, kiểm thử được)
function buildInvoiceEmail(inv, { reminder = false, appUrl = '' } = {}) {
  const overdue = Number(inv.days_overdue) > 0;
  const subject = reminder
    ? `${overdue ? 'Quá hạn' : 'Nhắc hạn'} thanh toán tiền phòng tháng ${period(inv.period)} – phòng ${inv.room_code}`
    : `Hóa đơn tiền phòng tháng ${period(inv.period)} – phòng ${inv.room_code}`;
  const lines = [
    `Chào ${inv.tenant_name || 'bạn'},`,
    '',
    reminder
      ? (overdue ? `Hóa đơn tháng ${period(inv.period)} đã quá hạn ${inv.days_overdue} ngày.` : `Hóa đơn tháng ${period(inv.period)} sắp đến hạn thanh toán.`)
      : `${inv.house_name} gửi bạn hóa đơn tháng ${period(inv.period)}.`,
    `Phòng: ${inv.room_code}`,
    `Tổng tiền: ${money(inv.total)}`,
    `Hạn thanh toán: ${vnDate(inv.due_date)}`,
  ];
  if (inv.bank_account) {
    lines.push(`Chuyển khoản: ${inv.bank_account}${inv.bank_account_name ? ` – ${inv.bank_account_name}` : ''}`);
    if (inv.transfer_content) lines.push(`Nội dung chuyển khoản: ${inv.transfer_content}`);
  }
  lines.push('', `Xem chi tiết và quét mã QR: ${appUrl}/invoices/${inv.id}`, 'Sau khi chuyển khoản, bấm "Tôi đã thanh toán" trên hóa đơn để chủ trọ xác nhận.', '', 'Email gửi tự động từ ứng dụng quản lý nhà trọ.');
  return { subject, text: lines.join('\n') };
}

// Lấy đủ thông tin để gửi thông báo một hóa đơn
async function loadInvoiceForNotify(invoiceId) {
  const [rows] = await pool.query(
    `SELECT i.*, r.code AS room_code, r.house_id, h.name AS house_name, h.owner_id,
       h.bank_bin, h.bank_account, h.bank_account_name,
       t.full_name AS tenant_name, COALESCE(t.email, u.email) AS tenant_email, t.user_id AS tenant_user_id,
       DATEDIFF(CURDATE(), i.due_date) AS days_overdue
     FROM invoices i
     JOIN rooms r ON r.id = i.room_id
     JOIN houses h ON h.id = r.house_id
     LEFT JOIN contracts c ON c.id = i.contract_id
     LEFT JOIN tenants t ON t.id = c.tenant_id
     LEFT JOIN users u ON u.id = t.user_id
     WHERE i.id = ?`,
    [invoiceId]
  );
  return rows[0] || null;
}

/**
 * Gửi thông báo hóa đơn: email (nếu người thuê có email) + thông báo trong ứng dụng (nếu có tài khoản).
 * Trả về { email: 'sent'|'failed'|'skipped', in_app: boolean }
 */
async function sendInvoiceNotice(invoiceId, { reminder = false } = {}) {
  const inv = await loadInvoiceForNotify(invoiceId);
  if (!inv) throw new Error('Không tìm thấy hóa đơn');
  inv.transfer_content = transferContent(inv.room_code, inv.period);
  const mail = buildInvoiceEmail(inv, { reminder, appUrl: process.env.APP_URL || 'http://localhost:5173' });
  const result = { invoice_id: inv.id, room_code: inv.room_code, email: 'skipped', in_app: false };

  if (inv.tenant_email) {
    let status = 'sent';
    try {
      await sendMail({ to: inv.tenant_email, subject: mail.subject, text: mail.text });
    } catch (err) {
      status = 'failed';
      console.warn(`[thông báo] Gửi email hóa đơn ${inv.id} lỗi: ${err.message}`);
    }
    // Nhật ký email: gắn với tài khoản người thuê, chưa có tài khoản thì gắn với chủ trọ
    await pool.query(
      "INSERT INTO notifications (user_id, invoice_id, channel, title, body, status, sent_at) VALUES (?, ?, 'email', ?, ?, ?, IF(? = 'sent', NOW(), NULL))",
      [inv.tenant_user_id || inv.owner_id, inv.id, mail.subject, `Gửi tới ${inv.tenant_email}\n${mail.text}`, status, status]
    );
    result.email = status;
  }
  if (inv.tenant_user_id) {
    await notifyInApp(inv.tenant_user_id, mail.subject, `Tổng ${money(inv.total)}, hạn ${vnDate(inv.due_date)}.`, inv.id);
    result.in_app = true;
  }
  return result;
}

module.exports = { notifyInApp, buildInvoiceEmail, sendInvoiceNotice, loadInvoiceForNotify };

// [1.4.2.5] Cảnh báo hợp đồng sắp hết hạn, gửi email nhắc chủ trọ
// - sendExpiringReminders(): gom hợp đồng sắp hết hạn theo từng chủ trọ, gửi 1 email/chủ trọ
// - startContractReminderJob(): chạy mỗi ngày một lần khi server đang bật
// Chưa cấu hình SMTP thì nội dung email được in ra console (xem utils/mailer.js).
const pool = require('../config/db');
const { sendMail } = require('./mailer');

const pad = (n) => String(n).padStart(2, '0');
const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const vnDate = (s) => String(s).slice(0, 10).split('-').reverse().join('/');

/**
 * @param {object} opt
 * @param {number} opt.days      Số ngày tới (mặc định 30)
 * @param {number[]|null} opt.houseIds  Giới hạn nhà trọ (null = tất cả)
 * @param {boolean} opt.force    true = gửi kể cả khi hôm nay đã gửi
 * @returns {Promise<{landlords:number, contracts:number}>}
 */
async function sendExpiringReminders({ days = 30, houseIds = null, force = false } = {}) {
  const where = ["c.status = 'active'", 'c.end_date <= DATE_ADD(CURDATE(), INTERVAL ? DAY)'];
  const params = [Number(days)];
  if (houseIds) {
    if (!houseIds.length) return { landlords: 0, contracts: 0 };
    where.push('h.id IN (?)');
    params.push(houseIds);
  }
  const [rows] = await pool.query(
    `SELECT c.id, c.end_date, DATEDIFF(c.end_date, CURDATE()) AS days_left, r.code AS room_code,
       t.full_name AS tenant_name, t.phone AS tenant_phone,
       h.name AS house_name, u.id AS owner_id, u.full_name AS owner_name, u.email AS owner_email
     FROM contracts c
     JOIN rooms r ON r.id = c.room_id
     JOIN houses h ON h.id = r.house_id
     JOIN users u ON u.id = h.owner_id
     JOIN tenants t ON t.id = c.tenant_id
     WHERE ${where.join(' AND ')}
     ORDER BY u.id, c.end_date`,
    params
  );

  const byOwner = new Map();
  for (const r of rows) {
    if (!byOwner.has(r.owner_id)) byOwner.set(r.owner_id, []);
    byOwner.get(r.owner_id).push(r);
  }

  const title = `Hợp đồng sắp hết hạn – ${vnDate(localDate())}`;
  let landlords = 0;
  for (const [ownerId, list] of byOwner) {
    if (!force) {
      const [sent] = await pool.query(
        "SELECT id FROM notifications WHERE user_id = ? AND title = ? AND channel = 'email' LIMIT 1",
        [ownerId, title]
      );
      if (sent[0]) continue; // hôm nay đã nhắc
    }
    const lines = list.map((c) => {
      const when = c.days_left < 0 ? `đã quá hạn ${-c.days_left} ngày` : `còn ${c.days_left} ngày`;
      return `- ${c.house_name} · Phòng ${c.room_code} · ${c.tenant_name}${c.tenant_phone ? ` (${c.tenant_phone})` : ''}: hết hạn ${vnDate(c.end_date)} (${when})`;
    });
    const text = `Chào ${list[0].owner_name},\n\nCó ${list.length} hợp đồng thuê sắp hết hạn trong ${days} ngày tới:\n${lines.join('\n')}\n\nVào mục "Hợp đồng" để gia hạn hoặc kết thúc hợp đồng.\n`;
    let status = 'sent';
    try {
      await sendMail({ to: list[0].owner_email, subject: title, text, html: text.replace(/\n/g, '<br>') });
    } catch (err) {
      status = 'failed';
      console.error('[Nhắc hợp đồng] Gửi email lỗi:', err.message);
    }
    await pool.query(
      "INSERT INTO notifications (user_id, channel, title, body, status, sent_at) VALUES (?, 'email', ?, ?, ?, NOW())",
      [ownerId, title, text, status]
    );
    landlords++;
  }
  return { landlords, contracts: rows.length };
}

// Chạy nhắc hằng ngày. Tắt bằng CONTRACT_REMINDER=off trong .env
function startContractReminderJob() {
  if (process.env.CONTRACT_REMINDER === 'off') return;
  const days = Number(process.env.CONTRACT_REMINDER_DAYS || 30);
  const run = () => sendExpiringReminders({ days })
    .then((r) => { if (r.landlords) console.log(`[Nhắc hợp đồng] Đã nhắc ${r.landlords} chủ trọ về ${r.contracts} hợp đồng`); })
    .catch((err) => console.error('[Nhắc hợp đồng] Lỗi:', err.message));
  setTimeout(run, 10 * 1000);
  setInterval(run, 24 * 60 * 60 * 1000);
}

module.exports = { sendExpiringReminders, startContractReminderJob };

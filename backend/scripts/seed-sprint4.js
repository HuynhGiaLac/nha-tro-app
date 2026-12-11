// [1.4.1.1] Dữ liệu mẫu Sprint 4: đơn giá, phí dịch vụ, chỉ số điện nước 2 kỳ gần nhất, hóa đơn kỳ cũ
// KHÔNG xóa dữ liệu, chạy lại nhiều lần vẫn an toàn (đã có thì bỏ qua).
//   npm run db:seed-s4          -> chỉ áp dụng cho nhà trọ của tài khoản demo chutro@nhatro.local
//   npm run db:seed-s4 -- --all -> áp dụng cho mọi nhà trọ
// Được gọi tự động ở cuối "npm run db:init".
require('dotenv').config();
const path = require('path');
const mysql = require('mysql2/promise');
const { generateInvoices, shiftPeriod } = require(path.join(__dirname, '../src/utils/billing'));

const pad = (n) => String(n).padStart(2, '0');
const thisPeriod = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };

async function seedSprint4(conn, houseIds) {
  const older = shiftPeriod(thisPeriod(), -2); // ví dụ 2026-10: đã lập hóa đơn, đã thu
  const last = shiftPeriod(thisPeriod(), -1); // ví dụ 2026-11: đã ghi chỉ số, chờ chủ trọ lập hóa đơn
  let readingCount = 0;
  let invoiceCount = 0;

  for (const houseId of houseIds) {
    const [prices] = await conn.query('SELECT id FROM utility_prices WHERE house_id = ? LIMIT 1', [houseId]);
    if (!prices[0]) {
      await conn.query('INSERT INTO utility_prices (house_id, electricity_price, water_price, water_mode, effective_from) VALUES (?,?,?,?,?)',
        [houseId, 3500, 20000, 'meter', '2026-01-01']);
    }
    const [fees] = await conn.query('SELECT id FROM service_fees WHERE house_id = ? LIMIT 1', [houseId]);
    if (!fees[0]) {
      await conn.query('INSERT INTO service_fees (house_id, name, amount, unit) VALUES ?', [[
        [houseId, 'Rác', 30000, 'room'], [houseId, 'Wifi', 50000, 'room'], [houseId, 'Gửi xe máy', 100000, 'person'],
      ]]);
    }

    // Chỉ số cho các phòng đang có hợp đồng hiệu lực
    const [rooms] = await conn.query(
      `SELECT DISTINCT r.id FROM rooms r JOIN contracts c ON c.room_id = r.id AND c.status = 'active'
       WHERE r.house_id = ? ORDER BY r.id`,
      [houseId]
    );
    for (const [idx, room] of rooms.entries()) {
      const e0 = 1000 + idx * 137;
      const w0 = 100 + idx * 11;
      const e1 = e0 + 80 + ((idx * 23) % 70); // 80 – 149 kWh
      const w1 = w0 + 3 + (idx % 5); // 3 – 7 m³
      const e2 = e1 + 85 + ((idx * 31) % 75);
      const w2 = w1 + 3 + ((idx + 2) % 5);
      const [a] = await conn.query(
        'INSERT IGNORE INTO meter_readings (room_id, period, electric_old, electric_new, water_old, water_new) VALUES (?,?,?,?,?,?), (?,?,?,?,?,?)',
        [room.id, older, e0, e1, w0, w1, room.id, last, e1, e2, w1, w2]
      );
      readingCount += a.affectedRows;
    }

    // Hóa đơn kỳ cũ đã thu tiền (để có lịch sử). Kỳ gần nhất để chủ trọ tự bấm "Lập hóa đơn" khi demo.
    const result = await generateInvoices(conn, { houseId, period: older });
    invoiceCount += result.created.length;
    if (result.created.length) {
      const [owner] = await conn.query('SELECT owner_id FROM houses WHERE id = ?', [houseId]);
      for (const inv of result.created) {
        await conn.query("UPDATE invoices SET status = 'paid', paid_at = CONCAT(due_date, ' 09:00:00') WHERE id = ?", [inv.id]);
        await conn.query(
          "INSERT INTO payments (invoice_id, amount, method, confirmed_by, confirmed_at, note) VALUES (?, ?, 'cash', ?, NOW(), 'Dữ liệu mẫu')",
          [inv.id, inv.total, owner[0].owner_id]
        );
      }
    }
  }
  return { readingCount, invoiceCount, older, last };
}

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'nha_tro',
    charset: 'utf8mb4',
    dateStrings: true,
  });
  const all = process.argv.includes('--all');
  const [houses] = all
    ? await conn.query('SELECT id FROM houses')
    : await conn.query("SELECT h.id FROM houses h JOIN users u ON u.id = h.owner_id WHERE u.email = 'chutro@nhatro.local'");
  if (!houses.length) {
    console.log('Không có nhà trọ phù hợp (thêm --all để áp dụng cho mọi nhà trọ).');
  } else {
    const r = await seedSprint4(conn, houses.map((h) => h.id));
    console.log(`✔ Sprint 4: thêm ${r.readingCount} bản ghi chỉ số (kỳ ${r.older}, ${r.last}), ${r.invoiceCount} hóa đơn kỳ ${r.older}`);
  }
  await conn.end();
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Lỗi nạp dữ liệu Sprint 4:', err.message);
    process.exit(1);
  });
}

module.exports = { seedSprint4 };

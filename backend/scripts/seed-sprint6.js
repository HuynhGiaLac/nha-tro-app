// Sprint 6: cập nhật CSDL cũ cho thanh toán QR, công nợ, sự cố. KHÔNG xóa dữ liệu, chạy lại nhiều lần vẫn an toàn.
//   npm run db:seed-s6
// - Thêm cột incidents.landlord_note nếu CSDL tạo từ trước Sprint 6
// - Nhà trọ mẫu "Nhà trọ Minh An" chưa có tài khoản nhận tiền thì gắn tài khoản DEMO để thử mã VietQR
//   (số tài khoản giả, chủ trọ thật nhập tài khoản của mình ở trang Đơn giá)
require('dotenv').config();
const mysql = require('mysql2/promise');

async function seedSprint6(conn) {
  const [col] = await conn.query(
    "SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'incidents' AND COLUMN_NAME = 'landlord_note'"
  );
  let added = false;
  if (!Number(col[0].n)) {
    await conn.query("ALTER TABLE incidents ADD COLUMN landlord_note VARCHAR(255) NULL COMMENT 'Ghi chú xử lý của chủ trọ (Sprint 6)' AFTER status");
    added = true;
  }
  const [r] = await conn.query(
    "UPDATE houses SET bank_bin = '970436', bank_account = '0123456789', bank_account_name = 'NGUYEN VAN A' WHERE name = 'Nhà trọ Minh An' AND (bank_account IS NULL OR bank_account = '')"
  );
  return { added, demoBank: r.affectedRows };
}

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'nha_tro',
    charset: 'utf8mb4',
  });
  const r = await seedSprint6(conn);
  console.log(r.added ? '✔ Đã thêm cột incidents.landlord_note' : '✔ Bảng incidents đã đủ cột');
  console.log(r.demoBank ? '✔ Đã gắn tài khoản DEMO cho Nhà trọ Minh An' : '✔ Không cần gắn tài khoản DEMO');
  await conn.end();
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Lỗi:', err.message);
    process.exit(1);
  });
}

module.exports = { seedSprint6 };

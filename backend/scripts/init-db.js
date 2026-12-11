// Khởi tạo CSDL từ database/schema.sql và nạp dữ liệu mẫu.
//   npm run db:init       -> tạo lại toàn bộ bảng (XÓA dữ liệu cũ) + dữ liệu mẫu
//   npm run db:seed       -> chỉ nạp dữ liệu mẫu (bảng phải đang trống)
//   npm run db:seed-s4    -> chỉ thêm dữ liệu Sprint 4, KHÔNG xóa dữ liệu cũ (xem seed-sprint4.js)
// Dữ liệu mẫu là dữ liệu giả, không chứa thông tin cá nhân thật.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const { seedSprint4 } = require('./seed-sprint4');

const DB_NAME = process.env.DB_NAME || 'nha_tro';

const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Huỳnh'];
const DEM = ['Văn', 'Thị', 'Minh', 'Quốc', 'Thanh', 'Gia', 'Ngọc', 'Hữu'];
const TEN = ['An', 'Bình', 'Châu', 'Dũng', 'Giang', 'Hà', 'Khoa', 'Linh', 'My', 'Nam', 'Phúc', 'Quân', 'Sơn', 'Trang', 'Uyên', 'Vy', 'Tùng', 'Yến', 'Hải', 'Lan'];
const QUE = ['Long An', 'Tiền Giang', 'Bến Tre', 'Đồng Nai', 'Bình Định', 'Quảng Ngãi', 'Cần Thơ', 'Đắk Lắk', 'Nghệ An', 'Tây Ninh'];

async function run() {
  const seedOnly = process.argv.includes('--seed-only');
  const base = {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    charset: 'utf8mb4',
  };

  if (!seedOnly) {
    const schemaConn = await mysql.createConnection(base);
    let sql = fs.readFileSync(path.join(__dirname, '../../database/schema.sql'), 'utf8');
    sql = sql.replace(/\bnha_tro\b/g, DB_NAME).replace(/^\s*--.*$/gm, '');
    const statements = sql.split(';').map((s) => s.trim()).filter(Boolean);
    for (const st of statements) await schemaConn.query(st);
    await schemaConn.end();
    console.log(`✔ Đã tạo CSDL "${DB_NAME}" và các bảng`);
  }

  const conn = await mysql.createConnection({ ...base, database: DB_NAME, dateStrings: true });

  const hash = (p) => bcrypt.hash(p, 10);

  // --- Tài khoản mẫu ---
  const [admin] = await conn.query('INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?,?,?,?,?)',
    ['Quản trị hệ thống', 'admin@nhatro.local', '0900000001', await hash('Admin@123'), 'admin']);
  const [landlord] = await conn.query('INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?,?,?,?,?)',
    ['Nguyễn Văn A', 'chutro@nhatro.local', '0900000002', await hash('Chutro@123'), 'landlord']);

  // --- Nhà trọ ---
  const [house] = await conn.query(
    'INSERT INTO houses (owner_id, name, address, bank_bin, bank_account, bank_account_name) VALUES (?,?,?,?,?,?)',
    [landlord.insertId, 'Nhà trọ Minh An', '12 Đường số 7, P. Tân Phú, TP. Thủ Đức, TP.HCM', '970436', '0123456789', 'NGUYEN VAN A']
  );
  const houseId = house.insertId;

  // --- 24 phòng: 3 tầng x 8 phòng ---
  const rooms = [];
  for (let floor = 1; floor <= 3; floor++) {
    for (let i = 1; i <= 8; i++) {
      const code = `P${floor}0${i}`;
      const big = i === 1 || i === 8;
      const area = big ? 25 : 18;
      const rent = (big ? 3000000 : 2500000) - (floor - 1) * 100000;
      const [r] = await conn.query(
        'INSERT INTO rooms (house_id, code, floor, area_m2, base_rent, max_occupants, note) VALUES (?,?,?,?,?,?,?)',
        [houseId, code, floor, area, rent, big ? 3 : 2, big ? 'Có ban công' : null]
      );
      rooms.push({ id: r.insertId, code, rent, max: big ? 3 : 2 });
    }
  }

  // --- Người thuê: 18 phòng có người, 6 phòng trống ---
  const occupied = rooms.filter((_, idx) => idx % 4 !== 3); // 18 phòng
  let n = 0;
  const tenantPassword = await hash('Thue@1234');
  for (const room of occupied) {
    const people = n % 3 === 0 ? 2 : 1;
    let firstTenantId = null;
    for (let k = 0; k < people; k++) {
      const name = `${HO[n % HO.length]} ${DEM[(n * 3) % DEM.length]} ${TEN[n % TEN.length]}`;
      const phone = `09${String(10000000 + n * 7919).slice(-8)}`;
      let userId = null;
      // 3 người thuê đầu tiên có tài khoản để demo
      if (n < 3) {
        const [u] = await conn.query('INSERT INTO users (full_name, email, phone, password_hash, role) VALUES (?,?,?,?,?)',
          [name, `nguoithue${n + 1}@nhatro.local`, phone, tenantPassword, 'tenant']);
        userId = u.insertId;
      }
      const [t] = await conn.query(
        `INSERT INTO tenants (house_id, user_id, room_id, full_name, phone, email, id_number, date_of_birth, hometown, temp_residence_registered)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [houseId, userId, room.id, name, phone, n < 3 ? `nguoithue${n + 1}@nhatro.local` : null,
          `0792${String(n).padStart(8, '0')}`, `${1998 + (n % 7)}-0${1 + (n % 9)}-15`, QUE[n % QUE.length], n % 5 === 0 ? 0 : 1]
      );
      if (!firstTenantId) firstTenantId = t.insertId;
      n++;
    }
    await conn.query('UPDATE rooms SET status = "occupied" WHERE id = ?', [room.id]);
    // Hợp đồng đang hiệu lực (Sprint 4 dùng)
    const startMonth = 1 + (n % 10);
    await conn.query(
      'INSERT INTO contracts (room_id, tenant_id, start_date, end_date, rent, deposit, billing_day) VALUES (?,?,?,?,?,?,?)',
      [room.id, firstTenantId, `2026-${String(startMonth).padStart(2, '0')}-01`, `2027-${String(startMonth).padStart(2, '0')}-01`, room.rent, room.rent, 5]
    );
  }

  // --- Người thuê chưa xếp phòng ---
  await conn.query('INSERT INTO tenants (house_id, full_name, phone, hometown) VALUES (?,?,?,?)',
    [houseId, 'Trần Thị Mới', '0911222333', 'Vĩnh Long']);

  // --- Đơn giá, phí dịch vụ, nội quy, cấu hình ---
  await conn.query('INSERT INTO utility_prices (house_id, electricity_price, water_price, water_mode, effective_from) VALUES (?,?,?,?,?)',
    [houseId, 3500, 20000, 'meter', '2026-01-01']);
  await conn.query('INSERT INTO service_fees (house_id, name, amount, unit) VALUES ?', [[
    [houseId, 'Rác', 30000, 'room'],
    [houseId, 'Wifi', 50000, 'room'],
    [houseId, 'Gửi xe máy', 100000, 'person'],
  ]]);
  await conn.query('INSERT INTO house_rules (house_id, title, content, is_approved) VALUES ?', [[
    [houseId, 'Giờ giấc', 'Cổng đóng lúc 23h00 và mở lúc 5h00. Về sau 23h liên hệ chủ trọ để mở cổng.', 1],
    [houseId, 'Hạn đóng tiền', 'Tiền phòng và điện nước đóng trước ngày 5 hằng tháng. Trễ quá ngày 10 chủ trọ sẽ liên hệ nhắc.', 1],
    [houseId, 'Khách đến chơi', 'Khách ở lại qua đêm phải báo chủ trọ để đăng ký tạm trú theo quy định.', 1],
    [houseId, 'Tiền cọc', 'Tiền cọc bằng 1 tháng tiền phòng, hoàn trả khi kết thúc hợp đồng nếu không hư hỏng tài sản và báo trước 30 ngày.', 1],
    [houseId, 'Vệ sinh và an toàn', 'Không nấu ăn bằng bếp than; bỏ rác đúng nơi quy định trước 20h; không để xe ở lối thoát hiểm.', 1],
  ]]);
  await conn.query('INSERT INTO system_settings (setting_key, setting_value) VALUES ("chatbot_enabled", "1")');

  // Sprint 4: chỉ số điện nước 2 kỳ gần nhất + hóa đơn kỳ cũ đã thu
  const s4 = await seedSprint4(conn, [houseId]);

  console.log(`✔ Dữ liệu mẫu Sprint 4: chỉ số kỳ ${s4.older} và ${s4.last}, ${s4.invoiceCount} hóa đơn kỳ ${s4.older} (đã thu)`);
  console.log(`✔ Dữ liệu mẫu: 1 nhà trọ, ${rooms.length} phòng (${occupied.length} đang thuê), ${n + 1} người thuê`);
  console.log('  Tài khoản demo:');
  console.log('   admin@nhatro.local      / Admin@123   (quản trị)');
  console.log('   chutro@nhatro.local     / Chutro@123  (chủ trọ)');
  console.log('   nguoithue1@nhatro.local / Thue@1234   (người thuê)');
  await conn.end();
}

run().catch((err) => {
  console.error('Lỗi khởi tạo CSDL:', err.message);
  process.exit(1);
});

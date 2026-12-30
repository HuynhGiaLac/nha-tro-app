-- =====================================================================
-- CSDL: Ứng dụng quản lý nhà trọ tích hợp chatbot AI
-- MySQL 8.x · utf8mb4 · 17 bảng (yêu cầu ERD >= 8 bảng)
-- Sprint 3 dùng: users, password_resets, houses, rooms, tenants
-- Sprint 4+: contracts, utility_prices, service_fees, meter_readings,
--            invoices, invoice_items, payments, notifications,
--            house_rules, chat_conversations, chat_messages, incidents,
--            system_settings
-- =====================================================================

CREATE DATABASE IF NOT EXISTS nha_tro CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE nha_tro;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS system_settings, incidents, chat_messages, chat_conversations, house_rules,
  notifications, payments, invoice_items, invoices, meter_readings, service_fees, utility_prices,
  contracts, tenants, rooms, houses, password_resets, users;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Người dùng (3 vai trò)
CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  phone         VARCHAR(20),
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('admin','landlord','tenant') NOT NULL,
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Mã đặt lại mật khẩu (quên mật khẩu)
CREATE TABLE password_resets (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  token_hash  CHAR(64) NOT NULL,
  expires_at  DATETIME NOT NULL,
  used_at     DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX (token_hash)
);

-- 3. Nhà trọ (một chủ trọ có thể có nhiều khu)
CREATE TABLE houses (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  owner_id    INT NOT NULL,
  name        VARCHAR(120) NOT NULL,
  address     VARCHAR(255),
  bank_bin    VARCHAR(10)  NULL COMMENT 'Mã ngân hàng cho VietQR (Sprint 6)',
  bank_account VARCHAR(30) NULL,
  bank_account_name VARCHAR(100) NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_id) REFERENCES users(id)
);

-- 4. Phòng
CREATE TABLE rooms (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  house_id       INT NOT NULL,
  code           VARCHAR(20) NOT NULL,
  floor          INT NOT NULL DEFAULT 1,
  area_m2        DECIMAL(6,2),
  base_rent      INT NOT NULL COMMENT 'VNĐ/tháng',
  max_occupants  INT NOT NULL DEFAULT 2,
  status         ENUM('vacant','occupied') NOT NULL DEFAULT 'vacant',
  is_hidden      TINYINT(1) NOT NULL DEFAULT 0,
  note           VARCHAR(255),
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (house_id) REFERENCES houses(id),
  UNIQUE KEY uq_room_code (house_id, code)
);

-- 5. Người thuê (hồ sơ); user_id có khi người thuê được cấp tài khoản
CREATE TABLE tenants (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  house_id      INT NOT NULL,
  user_id       INT NULL UNIQUE,
  room_id       INT NULL COMMENT 'Phòng đang ở',
  full_name     VARCHAR(100) NOT NULL,
  phone         VARCHAR(20),
  email         VARCHAR(120),
  id_number     VARCHAR(20) COMMENT 'CCCD',
  date_of_birth DATE,
  hometown      VARCHAR(150),
  temp_residence_registered TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Đã đăng ký tạm trú',
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (house_id) REFERENCES houses(id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE SET NULL
);

-- 6. Hợp đồng thuê (Sprint 4)
CREATE TABLE contracts (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  room_id       INT NOT NULL,
  tenant_id     INT NOT NULL COMMENT 'Người đứng tên hợp đồng',
  start_date    DATE NOT NULL,
  end_date      DATE NOT NULL,
  rent          INT NOT NULL,
  deposit       INT NOT NULL DEFAULT 0,
  billing_day   TINYINT NOT NULL DEFAULT 5 COMMENT 'Hạn đóng tiền hằng tháng',
  status        ENUM('active','ended','terminated') NOT NULL DEFAULT 'active',
  terminated_at DATE NULL,
  note          VARCHAR(255),
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (room_id) REFERENCES rooms(id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id)
);

-- 7. Đơn giá điện nước theo nhà trọ (Sprint 4)
CREATE TABLE utility_prices (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  house_id          INT NOT NULL,
  electricity_price INT NOT NULL COMMENT 'VNĐ/kWh',
  water_price       INT NOT NULL COMMENT 'VNĐ/m3 hoặc VNĐ/người',
  water_mode        ENUM('meter','per_person') NOT NULL DEFAULT 'meter',
  effective_from    DATE NOT NULL,
  FOREIGN KEY (house_id) REFERENCES houses(id)
);

-- 8. Phí dịch vụ (rác, wifi, gửi xe...) (Sprint 4)
CREATE TABLE service_fees (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  house_id  INT NOT NULL,
  name      VARCHAR(100) NOT NULL,
  amount    INT NOT NULL,
  unit      ENUM('room','person') NOT NULL DEFAULT 'room',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  FOREIGN KEY (house_id) REFERENCES houses(id)
);

-- 9. Chỉ số điện nước hằng tháng (Sprint 4)
CREATE TABLE meter_readings (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  room_id      INT NOT NULL,
  period       CHAR(7) NOT NULL COMMENT 'YYYY-MM',
  electric_old INT NOT NULL,
  electric_new INT NOT NULL,
  water_old    INT NOT NULL,
  water_new    INT NOT NULL,
  recorded_by  INT NULL,
  recorded_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (room_id) REFERENCES rooms(id),
  FOREIGN KEY (recorded_by) REFERENCES users(id),
  UNIQUE KEY uq_reading (room_id, period)
);

-- 10. Hóa đơn tháng (Sprint 4–5)
CREATE TABLE invoices (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  room_id     INT NOT NULL,
  contract_id INT NULL,
  period      CHAR(7) NOT NULL,
  total       INT NOT NULL DEFAULT 0,
  due_date    DATE NOT NULL,
  status      ENUM('unpaid','tenant_reported','paid','cancelled') NOT NULL DEFAULT 'unpaid',
  issued_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at     DATETIME NULL,
  FOREIGN KEY (room_id) REFERENCES rooms(id),
  FOREIGN KEY (contract_id) REFERENCES contracts(id),
  UNIQUE KEY uq_invoice (room_id, period)
);

-- 11. Chi tiết hóa đơn
CREATE TABLE invoice_items (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  invoice_id  INT NOT NULL,
  type        ENUM('rent','electric','water','service','other') NOT NULL,
  description VARCHAR(150) NOT NULL,
  quantity    DECIMAL(10,2) NOT NULL DEFAULT 1,
  unit_price  INT NOT NULL,
  amount      INT NOT NULL,
  FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
);

-- 12. Thanh toán (Sprint 6)
CREATE TABLE payments (
  id                    INT AUTO_INCREMENT PRIMARY KEY,
  invoice_id            INT NOT NULL,
  amount                INT NOT NULL,
  method                ENUM('cash','transfer','vietqr') NOT NULL DEFAULT 'transfer',
  reported_by_tenant_at DATETIME NULL,
  confirmed_by          INT NULL,
  confirmed_at          DATETIME NULL,
  note                  VARCHAR(255),
  FOREIGN KEY (invoice_id) REFERENCES invoices(id),
  FOREIGN KEY (confirmed_by) REFERENCES users(id)
);

-- 13. Thông báo (Sprint 6)
CREATE TABLE notifications (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  invoice_id INT NULL,
  channel    ENUM('email','in_app') NOT NULL DEFAULT 'in_app',
  title      VARCHAR(150) NOT NULL,
  body       TEXT,
  status     ENUM('pending','sent','failed','read') NOT NULL DEFAULT 'pending',
  sent_at    DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (invoice_id) REFERENCES invoices(id)
);

-- 14. Nội quy nhà trọ (nguồn tri thức cho chatbot, chỉ dùng mục đã duyệt)
CREATE TABLE house_rules (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  house_id    INT NOT NULL,
  title       VARCHAR(150) NOT NULL,
  content     TEXT NOT NULL,
  is_approved TINYINT(1) NOT NULL DEFAULT 0,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (house_id) REFERENCES houses(id)
);

-- 15. Hội thoại chatbot (Sprint 5)
CREATE TABLE chat_conversations (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  tenant_user_id  INT NOT NULL,
  house_id        INT NOT NULL,
  status          ENUM('bot','handed_over','closed') NOT NULL DEFAULT 'bot',
  handed_over_at  DATETIME NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_user_id) REFERENCES users(id),
  FOREIGN KEY (house_id) REFERENCES houses(id)
);

-- 16. Nhật ký tin nhắn chatbot
CREATE TABLE chat_messages (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  conversation_id INT NOT NULL,
  sender          ENUM('tenant','bot','landlord') NOT NULL,
  content         TEXT NOT NULL,
  tool_calls      JSON NULL,
  latency_ms      INT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (conversation_id) REFERENCES chat_conversations(id) ON DELETE CASCADE
);

-- 17. Báo sự cố (Sprint 6, mức Tốt)
CREATE TABLE incidents (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  room_id     INT NOT NULL,
  reported_by INT NOT NULL,
  category    ENUM('electric','water','equipment','other') NOT NULL DEFAULT 'other',
  description TEXT NOT NULL,
  status      ENUM('new','in_progress','done') NOT NULL DEFAULT 'new',
  landlord_note VARCHAR(255) NULL COMMENT 'Ghi chú xử lý của chủ trọ (Sprint 6)',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (room_id) REFERENCES rooms(id),
  FOREIGN KEY (reported_by) REFERENCES users(id)
);

-- Cấu hình hệ thống (bật/tắt chatbot...)
CREATE TABLE system_settings (
  setting_key   VARCHAR(50) PRIMARY KEY,
  setting_value VARCHAR(255) NOT NULL
);

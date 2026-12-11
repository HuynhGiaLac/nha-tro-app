# Ứng dụng quản lý nhà trọ tích hợp chatbot AI

Đồ án MAN104 – nhóm 10. Công nghệ: **ReactJS (Vite) · Node.js/Express · MySQL · REST API + Swagger**.

```
nha-tro-app/
├── database/schema.sql      # ERD 17 bảng (dùng cho cả 8 Sprint)
├── backend/                 # REST API, cổng 4000
│   ├── src/routes/          # auth, users, houses, rooms, tenants (Sprint 3)
│   ├── src/docs/openapi.js  # tài liệu Swagger
│   └── scripts/init-db.js   # tạo bảng + dữ liệu mẫu
└── frontend/                # giao diện React, cổng 5173
```

## Tình trạng: v0.1 – Sprint 3 (28/11 – 04/12/2026)

| WBS | Nội dung | Trạng thái |
|---|---|---|
| 1.3.1.1 | Bảng người dùng, vai trò; phòng, người thuê (+ toàn bộ ERD) | ✅ |
| 1.3.2.1 | API đăng ký, đăng nhập (JWT), quên mật khẩu | ✅ |
| 1.3.2.2 | Phân quyền 3 vai trò | ✅ |
| 1.3.2.3 | API phòng, người thuê; tìm kiếm, lọc | ✅ |
| 1.3.2.4 | API quản lý tài khoản (admin) | ✅ |
| 1.3.2.5 | Swagger, xử lý lỗi, ghi log | ✅ |
| 1.3.3.1 – 1.3.3.4 | Màn hình đăng nhập, phòng, người thuê, quản trị; responsive | ✅ |
| 1.3.1.2 | Nhập dữ liệu thật của nhà trọ | ⏳ Nhựt nhập qua giao diện |
| 1.3.4.x | Kiểm thử | ⏳ Tiến (danh sách gợi ý bên dưới) |

## v0.2 – Sprint 4 (05/12 – 11/12/2026): hợp đồng, điện nước, hóa đơn tháng

| WBS | Nội dung | File chính | Trạng thái |
|---|---|---|---|
| 1.4.1.1 | Dữ liệu mẫu chỉ số điện nước, hóa đơn (bảng đã có sẵn trong schema) | `backend/scripts/seed-sprint4.js` | Có code, chờ kiểm thử |
| 1.4.2.1 | API hợp đồng: tạo, gia hạn, kết thúc | `backend/src/routes/contracts.routes.js` | Có code, chờ kiểm thử |
| 1.4.2.2 | API ghi chỉ số, chặn chỉ số mới < cũ | `backend/src/routes/readings.routes.js` | Có code, chờ kiểm thử |
| 1.4.2.3 | Bộ tính hóa đơn, lập hàng loạt | `backend/src/utils/billing.js`, `routes/invoices.routes.js` | Có code + unit test |
| 1.4.2.4 | API đơn giá điện nước, phí dịch vụ | `backend/src/routes/pricing.routes.js` | Có code, chờ kiểm thử |
| 1.4.2.5 | Nhắc hợp đồng sắp hết hạn qua email (mỗi ngày) | `backend/src/utils/contractReminder.js` | Có code, chờ kiểm thử |
| 1.4.3.1 | Màn hình hợp đồng, nhập chỉ số | `frontend/src/pages/ContractsPage.jsx`, `ReadingsPage.jsx` | Có code, chờ kiểm thử |
| 1.4.3.2 | Xem, in, xuất PDF hóa đơn | `InvoicesPage.jsx`, `InvoiceDetailPage.jsx`, `MyInvoicesPage.jsx` | Có code, chờ kiểm thử |
| 1.4.3.3 | Trang đơn giá, phí dịch vụ | `PricingPage.jsx` | Có code, chờ kiểm thử |
| 1.4.3.4 | Hợp đồng sắp hết hạn, lịch sử hợp đồng | `ContractExpiringPage.jsx` | Có code, chờ kiểm thử |
| 1.4.4.1 | Kiểm thử bộ tính hóa đơn, test case Sprint 4 | `backend/test/billing.test.js`, `docs/test-case-sprint-4.md` | Tiến chạy và ghi kết quả |

**Cập nhật từ Sprint 3 lên Sprint 4 (không mất dữ liệu):** KHÔNG chạy lại `npm run db:init`. Các bảng Sprint 4 đã có sẵn trong CSDL. Chỉ cần:

```bash
cd backend
npm run db:seed-s4   # thêm chỉ số điện nước mẫu 2 tháng gần nhất cho nhà trọ demo (chạy lại nhiều lần vẫn an toàn)
npm test             # chạy kiểm thử bộ tính hóa đơn (không cần MySQL)
npm run dev
```

**Luồng demo Sprint 4 (tài khoản chủ trọ):** Đơn giá (kiểm tra giá điện nước, phí) → Điện nước (kỳ tháng trước, nhập/kiểm tra chỉ số) → Lập hóa đơn → Hóa đơn → Xem / In → Xuất PDF. Hợp đồng → Sắp hết hạn → Gửi email nhắc (chưa cấu hình SMTP thì nội dung email in ở terminal backend). Người thuê: Hóa đơn → xem chi tiết.

Tắt nhắc hợp đồng tự động: thêm `CONTRACT_REMINDER=off` vào `.env`. Đổi số ngày nhắc trước: `CONTRACT_REMINDER_DAYS=30`.

## Cài đặt và chạy (máy mỗi thành viên)

**Cần có:** Node.js 20 trở lên, MySQL 8 (có thể dùng XAMPP hoặc MySQL Workbench), Git.

```bash
# 1) Back-end
cd backend
npm install
cp .env.example .env          # Windows: copy .env.example .env
# mở .env: sửa DB_USER, DB_PASSWORD theo MySQL của bạn, đổi JWT_SECRET
npm run db:init               # tạo CSDL nha_tro + dữ liệu mẫu (XÓA dữ liệu cũ!)
npm run dev                   # http://localhost:4000 · Swagger: http://localhost:4000/api-docs

# 2) Front-end (mở terminal khác)
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

### Tài khoản demo

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Quản trị viên | admin@nhatro.local | Admin@123 |
| Chủ trọ | chutro@nhatro.local | Chutro@123 |
| Người thuê | nguoithue1@nhatro.local (đến nguoithue3) | Thue@1234 |

Dữ liệu mẫu: 1 nhà trọ, 24 phòng (18 đang thuê, 6 trống), khoảng 25 người thuê, đơn giá điện nước, phí dịch vụ, 5 điều nội quy đã duyệt. Toàn bộ là dữ liệu giả.

**Quên mật khẩu:** khi chưa cấu hình SMTP trong `.env`, đường link đặt lại mật khẩu được in ra ở terminal back-end.

## Quy tắc phân quyền

- **Chủ trọ**: chỉ thấy và sửa dữ liệu thuộc nhà trọ của mình. Back-end kiểm tra ở mọi API, không chỉ ẩn nút trên giao diện.
- **Người thuê**: không tự đăng ký. Chủ trọ cấp tài khoản khi thêm hồ sơ, hoặc bấm "Cấp tài khoản" sau. Người thuê chỉ xem được hồ sơ và phòng của chính mình.
- **Quản trị viên**: quản lý tài khoản, khóa/mở, đổi vai trò; xem được toàn bộ dữ liệu.
- Phòng **không bị xóa**, chỉ ẩn, để giữ lịch sử hóa đơn. Không ẩn được phòng đang có người.
- Trạng thái phòng (trống/đang thuê) tự cập nhật khi xếp, chuyển hoặc trả phòng.

## Quy ước GitHub (theo Definition of Done)

```bash
git checkout -b feature/NT-12-api-phong      # nhánh theo mã issue Jira
git commit -m "NT-12: API danh sách phòng có lọc theo trạng thái"
git push origin feature/NT-12-api-phong      # mở Pull Request, cần 1 người review rồi mới merge vào main
git tag v0.1 && git push origin v0.1         # sau Sprint Review 04/12
```

## Gợi ý kiểm thử Sprint 3 (cho QA)

1. Đăng nhập sai mật khẩu → báo "Email hoặc mật khẩu không đúng" (không lộ email nào tồn tại).
2. Đăng ký với mật khẩu `12345678` → bị từ chối (phải có chữ và số).
3. Người thuê gọi `GET /api/rooms` → 403. Chủ trọ gọi `GET /api/users` → 403.
4. Tạo chủ trọ thứ hai, gọi `GET /api/rooms/1` bằng token của người đó → 403.
5. Thêm phòng trùng mã `P101` → 409.
6. Xếp người thứ 3 vào phòng tối đa 2 người → báo đã đủ người.
7. Trả phòng người cuối cùng → phòng chuyển sang "Trống"; tỷ lệ lấp đầy ở Tổng quan thay đổi.
8. Ẩn phòng đang thuê → bị từ chối.
9. Admin khóa tài khoản người thuê → token cũ của người đó bị từ chối ngay.
10. Kiểm tra CSDL: cột `password_hash` là chuỗi bcrypt (`$2a$...`), không lưu mật khẩu gốc.
11. Mở trên điện thoại (hoặc DevTools ở chế độ mobile): menu ☰, bảng người thuê hiển thị dạng thẻ.

## Các bước tiếp theo

- **Sprint 4**: hợp đồng, đơn giá, ghi chỉ số điện nước, bộ tính hóa đơn, xuất PDF.
- **Sprint 5**: chatbot AI (tool calling, giới hạn phạm vi, ẩn danh dữ liệu, ghi log, chuyển chủ trọ).
- **Sprint 6**: email thông báo, xác nhận thanh toán, công nợ, VietQR, báo sự cố.
- **Sprint 7**: báo cáo thống kê, xuất Excel, triển khai lên VPS.

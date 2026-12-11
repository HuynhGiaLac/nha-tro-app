# Test case Sprint 4 – Hợp đồng, điện nước, hóa đơn tháng

**Người kiểm thử:** Nguyễn Quang Tiến (QA) · **Jira:** [1.4.4.1], [1.4.4.2]
**Môi trường:** máy cá nhân, XAMPP MySQL, backend `npm run dev`, frontend `npm run dev`
**Dữ liệu:** tài khoản demo `chutro@nhatro.local / Chutro@123`; chạy `npm run db:seed-s4` để có chỉ số mẫu

> Cột **Kết quả thực tế** và **Đạt/Không đạt**: người kiểm thử tự chạy rồi điền. Không điền trước.

## A. Kiểm thử tự động bộ tính hóa đơn

Trong thư mục `backend`, chạy `npm test`. Kết quả mong đợi: `pass 8`, `fail 0`.

| Mã | Nội dung | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|
| UT01 | `npm test` chạy 8 test case TC01 – TC08 trong `backend/test/billing.test.js` | | |

## B. Đối chiếu tính tay (TC01 trong file test)

Phòng 2 người, giá thuê 2.500.000 đ, điện 1120 → 1250, nước 210 → 215, giá điện 3.500 đ/kWh, giá nước 20.000 đ/m³, phí rác 30.000 đ/phòng, wifi 50.000 đ/phòng, gửi xe 100.000 đ/người.

| Khoản | Cách tính | Thành tiền |
|---|---|---|
| Tiền phòng | 1 × 2.500.000 | 2.500.000 |
| Điện | (1250 − 1120) = 130 kWh × 3.500 | 455.000 |
| Nước | (215 − 210) = 5 m³ × 20.000 | 100.000 |
| Rác | 1 × 30.000 | 30.000 |
| Wifi | 1 × 50.000 | 50.000 |
| Gửi xe | 2 người × 100.000 | 200.000 |
| **Tổng** | | **3.335.000** |

## C. Kiểm thử chức năng trên giao diện

| Mã | Chức năng | Các bước | Kết quả mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|---|
| HD01 | Tạo hợp đồng | Hợp đồng → + Tạo hợp đồng → chọn phòng trống, người thuê chưa xếp phòng, 12 tháng → Tạo | Hợp đồng hiện trong danh sách; người thuê được xếp vào phòng; phòng chuyển "Đang thuê" | | |
| HD02 | Không tạo 2 hợp đồng cho 1 phòng | Gọi API `POST /api/contracts` cho phòng đang có hợp đồng (Swagger) | Lỗi 409 "Phòng … đang có hợp đồng hiệu lực" | | |
| HD03 | Ngày kết thúc trước ngày bắt đầu | Tạo hợp đồng với ngày kết thúc < ngày bắt đầu | Báo lỗi, không tạo | | |
| HD04 | Gia hạn | Bấm Gia hạn → +12 tháng → đổi giá thuê | Ngày kết thúc và giá thuê cập nhật | | |
| HD05 | Kết thúc hợp đồng | Bấm Kết thúc → chọn "Chấm dứt trước hạn", tick trả phòng | Hợp đồng sang mục Lịch sử; phòng chuyển "Trống" | | |
| HD06 | Sắp hết hạn | Tab "Sắp hết hạn & lịch sử", chọn 30 ngày | Hiện các hợp đồng hết hạn ≤ 30 ngày, có nhãn số ngày còn lại | | |
| HD07 | Email nhắc | Bấm "Gửi email nhắc" | Thông báo đã gửi; cửa sổ backend in nội dung email (chưa cấu hình SMTP) | | |
| DG01 | Thêm đơn giá | Đơn giá → nhập giá điện, nước, ngày hiệu lực → Lưu | Đơn giá mới hiện trong Lịch sử | | |
| DG02 | Phí dịch vụ | Thêm phí "Máy giặt" 50.000/phòng → Ngưng | Phí hiện "Đã ngưng", không tính vào hóa đơn lập sau | | |
| CS01 | Nhập chỉ số | Điện nước → kỳ tháng trước → nhập điện mới, nước mới → Lưu | Thông báo đã lưu, trạng thái "Đã nhập" | | |
| CS02 | Chỉ số mới < cũ | Nhập điện mới nhỏ hơn điện cũ | Ô đỏ, nút Lưu bị khóa; gọi API trực tiếp trả lỗi 400 kèm danh sách phòng | | |
| CS03 | Chỉ số cũ tự điền | Mở kỳ kế tiếp | Chỉ số cũ = chỉ số mới của kỳ trước | | |
| HĐ01 | Lập hóa đơn hàng loạt | Bấm "Lập hóa đơn kỳ …" | Tạo hóa đơn cho phòng đã có chỉ số; phòng chưa có chỉ số nằm trong danh sách bỏ qua | | |
| HĐ02 | Không lập trùng | Bấm lập hóa đơn lần 2 cùng kỳ | Không tạo thêm; lý do "Đã có hóa đơn kỳ này" | | |
| HĐ03 | Số tiền đúng | Mở 1 hóa đơn, tính tay theo chỉ số và đơn giá | Tổng tiền khớp tính tay | | |
| HĐ04 | Hủy và lập lại | Hủy hóa đơn → sửa chỉ số → lập lại | Hóa đơn mới thay hóa đơn đã hủy | | |
| HĐ05 | In / xuất PDF | Xem / In → Xuất PDF → Save as PDF | File PDF chỉ có hóa đơn, không có menu | | |
| HĐ06 | Người thuê xem hóa đơn | Đăng nhập `nguoithue1@nhatro.local` → Hóa đơn | Chỉ thấy hóa đơn phòng mình; mở được chi tiết | | |
| HĐ07 | Phân quyền | Người thuê mở `/invoices/<id phòng khác>` | Báo "Bạn không có quyền xem hóa đơn này" | | |

## D. Hồi quy Sprint 3 ([1.4.4.2])

Chạy lại các test case trong `docs/test-case-sprint-3.md` (đăng nhập, phân quyền, phòng, người thuê) và ghi kết quả vào file đó hoặc bảng dưới.

| Mã | Nội dung | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|
| HQ01 | Đăng nhập 3 vai trò | | |
| HQ02 | Thêm/sửa/ẩn phòng | | |
| HQ03 | Thêm người thuê, xếp/chuyển phòng | | |

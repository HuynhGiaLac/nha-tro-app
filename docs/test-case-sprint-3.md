**Người viết:** Nguyễn Quang Tiến (QA / Tester)
**Môi trường:** máy local, Chrome, dữ liệu mẫu (`npm run db:init`)
**Ngày chạy:** [ĐIỀN]

Tài khoản demo: admin@nhatro.local / Admin@123 · chutro@nhatro.local / Chutro@123 · nguoithue1@nhatro.local / Thue@1234

Cột "Thực tế" và "Kết quả" (Đạt / Không đạt): Tiến chạy thử rồi điền.

| Mã | Chức năng | Các bước | Dữ liệu | Kết quả mong đợi | Thực tế | Kết quả |
|---|---|---|---|---|---|---|
| TC01 | Đăng nhập | Nhập email, mật khẩu đúng → Đăng nhập | chutro@nhatro.local / Chutro@123 | Vào trang Tổng quan | [ĐIỀN] | [ĐIỀN] |
| TC02 | Đăng nhập | Nhập sai mật khẩu | chutro@nhatro.local / sai123 | Báo "Email hoặc mật khẩu không đúng" | [ĐIỀN] | [ĐIỀN] |
| TC03 | Đăng nhập | Nhập email không tồn tại | abc@x.com / Abc12345 | Báo cùng thông báo như TC02 (không lộ email) | [ĐIỀN] | [ĐIỀN] |
| TC04 | Đăng ký | Đăng ký chủ trọ, mật khẩu yếu | Mật khẩu 12345678 | Từ chối: cần ≥ 8 ký tự gồm chữ và số | [ĐIỀN] | [ĐIỀN] |
| TC05 | Đăng ký | Đăng ký email đã tồn tại | chutro@nhatro.local | Báo "Email đã được sử dụng" | [ĐIỀN] | [ĐIỀN] |
| TC06 | Đổi mật khẩu | Hồ sơ → nhập sai mật khẩu hiện tại | – | Báo "Mật khẩu hiện tại không đúng" | [ĐIỀN] | [ĐIỀN] |
| TC07 | Quên mật khẩu | Nhập email → mở link trong terminal back-end → đặt mật khẩu mới | chutro@nhatro.local | Đăng nhập được bằng mật khẩu mới | [ĐIỀN] | [ĐIỀN] |
| TC08 | Phân quyền | Đăng nhập người thuê, vào /rooms | nguoithue1 | Bị chuyển về "Phòng của tôi" | [ĐIỀN] | [ĐIỀN] |
| TC09 | Phân quyền | Chủ trọ mở /users | chutro | Không vào được trang Tài khoản | [ĐIỀN] | [ĐIỀN] |
| TC10 | Phân quyền | Admin khóa tài khoản người thuê → người thuê tải lại trang | nguoithue1 | Bị đăng xuất, không đăng nhập lại được | [ĐIỀN] | [ĐIỀN] |
| TC11 | Phòng | Thêm phòng mới | P401, tầng 4, 2.500.000 | Phòng hiện trong danh sách, trạng thái Trống | [ĐIỀN] | [ĐIỀN] |
| TC12 | Phòng | Thêm phòng trùng mã | P101 | Báo dữ liệu bị trùng | [ĐIỀN] | [ĐIỀN] |
| TC13 | Phòng | Giá thuê = 0 hoặc để trống | 0 | Không lưu được | [ĐIỀN] | [ĐIỀN] |
| TC14 | Phòng | Lọc trạng thái "Trống" | – | Chỉ hiện phòng trống | [ĐIỀN] | [ĐIỀN] |
| TC15 | Phòng | Ẩn phòng đang có người thuê | P101 | Báo không thể ẩn phòng đang có người | [ĐIỀN] | [ĐIỀN] |
| TC16 | Người thuê | Thêm người thuê, xếp vào phòng trống | Trần Thị Mới → phòng trống | Phòng chuyển "Đang thuê"; Tổng quan giảm 1 phòng trống | [ĐIỀN] | [ĐIỀN] |
| TC17 | Người thuê | Xếp người vào phòng đã đủ số người tối đa | Phòng 2/2 người | Báo phòng đã đủ người | [ĐIỀN] | [ĐIỀN] |
| TC18 | Người thuê | Trả phòng người cuối cùng của phòng | – | Phòng chuyển về "Trống" | [ĐIỀN] | [ĐIỀN] |
| TC19 | Người thuê | Cấp tài khoản cho người thuê → đăng nhập bằng tài khoản đó | email mới, Abc12345 | Vào được "Phòng của tôi", thấy đúng phòng | [ĐIỀN] | [ĐIỀN] |
| TC20 | Bảo mật | Mở bảng users trong MySQL | – | Cột password_hash là chuỗi `$2a$...`, không có mật khẩu gốc | [ĐIỀN] | [ĐIỀN] |
| TC21 | Giao diện | Mở trên điện thoại (DevTools chế độ mobile) | – | Có nút menu ☰; bảng người thuê hiện dạng thẻ | [ĐIỀN] | [ĐIỀN] |
| TC22 | API | Mở http://localhost:4000/api-docs | – | Swagger hiện đủ nhóm Auth, Users, Rooms, Tenants | [ĐIỀN] | [ĐIỀN] |

## Tổng hợp
- Số test case đạt: [ĐIỀN] / 22
- Lỗi phát hiện (đã tạo issue Bug trên Jira): [ĐIỀN mã Jira hoặc "Không"]

Người kiểm thử: Nguyễn Quang Tiến


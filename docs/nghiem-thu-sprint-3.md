                                    Biên bản nghiệm thu Sprint 3 (28/11 – 04/12/2026)

Dự án: Ứng dụng quản lý nhà trọ tích hợp chatbot AI
Mốc: M3 – Demo v0.1 (đăng nhập, phân quyền, quản lý phòng, người thuê)
Người nghiệm thu: Ngô Huỳnh Thế (PM / Scrum Master)
Ngày nghiệm thu: [30/11/2026]
Đại diện chủ trọ dự demo:[HOÀNH ANH PHÚC]

1. Mục tiêu Sprint
Người dùng đăng nhập theo 3 vai trò (quản trị, chủ trọ, người thuê); chủ trọ quản lý phòng và hồ sơ người thuê; có tài liệu API Swagger.

2. Kết quả nghiệm thu từng việc

Đánh dấu cột Kết quả: Đạt / Chưa đạt.

| Mã Jira | Việc | Người làm | Tiêu chí chấp nhận | Kết quả |
|---|---|---|---|---|
| LLLL-63 | Bảng người dùng, vai trò; phòng, người thuê | Phúc | CSDL tạo được bằng `npm run db:init`, có dữ liệu mẫu | [Đạt] |
| LLLL-65 | API đăng ký, đăng nhập JWT, quên mật khẩu | Phúc | Đăng nhập đúng nhận token; sai báo lỗi chung; mật khẩu băm bcrypt | [Đạt] |
| LLLL-66 | Phân quyền 3 vai trò | Phúc | Người thuê gọi API phòng bị chặn 403; chủ trọ chỉ thấy nhà trọ của mình | [Chưa đạt] |
| LLLL-69 | Swagger, xử lý lỗi, ghi log | Phúc | Mở được /api-docs; lỗi trả JSON có message | [Chưa đạt] |
| LLLL-67 | API phòng, người thuê; tìm kiếm, lọc | Thế | Lọc phòng trống/đang thuê; tìm theo mã phòng, tên người thuê | [Đạt] |
| LLLL-68 | API quản lý tài khoản (admin) | Lạc | Admin tạo, khóa, đổi vai trò tài khoản | [Chưa đạt] |
| LLLL-70 | Trang đăng ký, đăng nhập, hồ sơ | Lạc | Đăng nhập, đăng ký chủ trọ, đổi mật khẩu trên giao diện | [Chưa đạt] |
| LLLL-71 | Màn hình phòng, chi tiết phòng, bộ lọc | Lạc | Thêm, sửa, ẩn phòng; lọc trạng thái; xem người đang ở | [Chưa đạt] |
| LLLL-72 | Bố cục responsive | Nhựt | Dùng được trên điện thoại: menu ☰, bảng thành thẻ | [Chưa đạt] |
| LLLL-73 | Trang quản trị người dùng | Nhựt | Admin xem, lọc, sửa tài khoản trên giao diện | [Chưa đạt] |
| LLLL-64 | Nhập dữ liệu thật của nhà trọ | Nhựt | Danh sách phòng, giá thuê thật đã nhập | [Đạt] |
| LLLL-74 | Test case chức năng | Tiến | Có test case và kết quả chạy | [Chưa đạt] |
| LLLL-75 | Kiểm thử API bằng Postman | Tiến | Bộ request Postman chạy được | [Chưa đạt] |
| LLLL-76 | Kiểm thử bảo mật cơ bản | Tiến | Kiểm tra phân quyền, mật khẩu băm | [Chưa đạt] |

## 3. Tổng hợp
- Số việc đạt: [4] / 14
- Việc chưa đạt chuyển sang Sprint 4:
- [LLLL-66] Phân quyền 3 vai trò | Phúc | Người thuê gọi API phòng bị chặn 403; chủ trọ chỉ thấy nhà trọ của mình | [Chưa đạt] |
- [LLLL-69] Swagger, xử lý lỗi, ghi log | Phúc | Mở được /api-docs; lỗi trả JSON có message | [Chưa đạt] |
- | [LLLL-68] | API quản lý tài khoản (admin) | Lạc | Admin tạo, khóa, đổi vai trò tài khoản | [Chưa đạt] |
- | [LLLL-70] | Trang đăng ký, đăng nhập, hồ sơ | Lạc | Đăng nhập, đăng ký chủ trọ, đổi mật khẩu trên giao diện | [Chưa đạt] |
- | [LLLL-71] | Màn hình phòng, chi tiết phòng, bộ lọc | Lạc | Thêm, sửa, ẩn phòng; lọc trạng thái; xem người đang ở | [Chưa đạt] |
- | [LLLL-72] | Bố cục responsive | Nhựt | Dùng được trên điện thoại: menu ☰, bảng thành thẻ | [Chưa đạt] |
- | [LLLL-73] | Trang quản trị người dùng | Nhựt | Admin xem, lọc, sửa tài khoản trên giao diện | [Chưa đạt] |
- | [LLLL-74] | Test case chức năng | Tiến | Có test case và kết quả chạy | [Chưa đạt] |
- | [LLLL-75] | Kiểm thử API bằng Postman | Tiến | Bộ request Postman chạy được | [Chưa đạt] |
- | [LLLL-76] | Kiểm thử bảo mật cơ bản | Tiến | Kiểm tra phân quyền, mật khẩu băm | [Chưa đạt] |
- Lỗi phát hiện (ghi thành issue Bug trên Jira): [ĐIỀN mã Jira hoặc "Không"]

## 4. Góp ý của đại diện chủ trọ
[ĐIỀN góp ý sau buổi demo, ví dụ: muốn chữ to hơn, thêm cột ghi chú, thêm icon menu, test case tạo app di động, chỉnh màu giao diện. ]

## 5. Kết luận
☐ Chưa đạt – lý do: [Chỉ tiêu thử nghiệm làm việc chưa đạt.]

Người nghiệm thu: Ngô Huỳnh Thế



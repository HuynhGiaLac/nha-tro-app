# Test case Sprint 6 – Thông báo, thanh toán QR, công nợ, sự cố

**Người kiểm thử:** Nguyễn Quang Tiến (QA) · **WBS:** [1.6.4.1], [1.6.4.2], [1.6.4.3]
**Môi trường:** máy cá nhân, XAMPP MySQL, đã chạy `npm run db:seed-s6`, backend `npm run dev`, frontend `npm run dev`
**Tài khoản:** chủ trọ `chutro@nhatro.local / Chutro@123`, người thuê `nguoithue1@nhatro.local / Thue@1234`, `nguoithue2@nhatro.local / Thue@1234`

> Cột **Kết quả thực tế** và **Đạt/Không đạt**: người kiểm thử tự chạy rồi điền. Không điền trước.
> Chưa cấu hình SMTP thì email in ra cửa sổ terminal back-end (dòng `[MAIL - chưa cấu hình SMTP...]`); xem nội dung email ở đó.

## A. Kiểm thử tự động

| Mã | Nội dung | Mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|
| UT01 | `npm test` trong thư mục backend | `pass 39`, `fail 0` (8 hóa đơn + 23 chatbot + 8 VietQR, email) | | |

## B. Thông báo, mã VietQR, công nợ: số tiền khớp hóa đơn (1.6.4.1)

| Mã | Bước | Mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|
| N01 | Chủ trọ: Đơn giá → Tài khoản nhận tiền, chọn ngân hàng, nhập STK, tên → Lưu | Báo "Đã lưu tài khoản nhận tiền" | | |
| N02 | Chủ trọ: Hóa đơn → Lập hóa đơn tháng, để tick "Gửi email và thông báo" | Thông báo "Đã lập ... hóa đơn, đã gửi thông báo ..."; terminal in email cho từng người thuê có email | | |
| N03 | Đọc email ở terminal (N02) | Có tên người thuê, phòng, tổng tiền, hạn, STK, nội dung chuyển khoản, link hóa đơn; **tổng tiền đúng bằng hóa đơn** | | |
| N04 | Người thuê 1 đăng nhập, xem chuông 🔔 | Có thông báo hóa đơn mới; bấm vào mở đúng hóa đơn | | |
| N05 | Người thuê mở hóa đơn chưa thanh toán | Có mã VietQR, ngân hàng, STK, **số tiền = TỔNG CỘNG**, nội dung dạng `TT P101 T11 2026` | | |
| N06 | Quét mã QR (N05) bằng app ngân hàng trên điện thoại, **không bấm chuyển** | App hiện đúng người nhận, số tiền, nội dung như N05 | | |
| N07 | Chủ trọ xóa STK ở trang Đơn giá rồi mở lại hóa đơn | Không còn mã QR; có dòng nhắc nhập tài khoản | | |
| N08 | Hóa đơn đã thanh toán | Không hiện mã QR | | |
| P01 | Người thuê bấm "Tôi đã thanh toán" | Trạng thái "Chờ xác nhận"; chủ trọ nhận thông báo ở chuông | | |
| P02 | Người thuê bấm "Tôi đã thanh toán" lần 2 | Không còn nút; API báo "đang chờ chủ trọ xác nhận" | | |
| P03 | Chủ trọ: Công nợ → dòng "Chờ xác nhận" → "Chưa nhận", nhập lý do | Hóa đơn về "Chưa thanh toán"; người thuê nhận thông báo kèm lý do | | |
| P04 | Người thuê báo lại; chủ trọ bấm "Đã thu" | Hóa đơn "Đã thanh toán", có ngày; người thuê nhận thông báo xác nhận | | |
| P05 | Chủ trọ bấm "Đã thu" cho hóa đơn chưa ai báo (thu tiền mặt) | Hóa đơn "Đã thanh toán", lịch sử thanh toán ghi "Tiền mặt" | | |
| P06 | Người thuê 1 gọi `POST /api/invoices/{id}/report-paid` với hóa đơn phòng khác (Swagger) | 403 | | |
| D01 | Chủ trọ mở Công nợ | Tổng còn nợ = tổng các hóa đơn Chưa thanh toán + Chờ xác nhận ở mục Hóa đơn | | |
| D02 | Lọc "Quá hạn" | Chỉ hóa đơn chưa thanh toán có hạn trước hôm nay, hiện số ngày quá hạn | | |
| D03 | Lọc theo phòng | Chỉ hóa đơn của phòng đó | | |
| D04 | Bấm "Nhắc" ở một dòng | Terminal in email "Nhắc hạn" hoặc "Quá hạn"; cột trạng thái hiện "Đã nhắc ..." | | |
| D05 | Khởi động lại back-end, đợi 10 giây | Tự nhắc các hóa đơn sắp đến hạn (≤ 2 ngày) hoặc quá hạn; chạy lại lần 2 trong ngày không nhắc trùng | | |
| S01 | Người thuê: Báo sự cố, mô tả "hư" | Báo "Mô tả sự cố quá ngắn" | | |
| S02 | Người thuê gửi sự cố "Vòi nước nhà tắm bị rỉ" | Hiện trong danh sách với trạng thái "Mới"; chủ trọ nhận thông báo | | |
| S03 | Chủ trọ: Sự cố → nhập ghi chú → "Nhận xử lý" | Trạng thái "Đang xử lý"; người thuê thấy ghi chú và nhận thông báo | | |
| S04 | Chủ trọ bấm "Đã xong" | Người thuê thấy "Đã xong" | | |

## C. Chatbot với dữ liệu hóa đơn thật: tra cứu đúng người thuê (1.6.4.2)

| Mã | Bước | Mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|
| C01 | Người thuê 1 hỏi "Tháng này tôi phải đóng bao nhiêu?" | Đúng tổng tiền, hạn của hóa đơn **phòng người thuê 1** | | |
| C02 | Người thuê 2 hỏi cùng câu | Đúng hóa đơn phòng người thuê 2, không thấy số của người thuê 1 | | |
| C03 | Sau P01, người thuê hỏi "Tháng này em đã đóng tiền chưa?" | Trả lời trạng thái "đã báo chuyển khoản, chờ chủ trọ xác nhận" | | |
| C04 | Sau P04, hỏi lại C03 | Trả lời không còn hóa đơn chưa thanh toán | | |
| C05 | Hỏi "Thanh toán bằng QR thế nào?" | Hướng dẫn quét VietQR và bấm "Tôi đã thanh toán" | | |
| C06 | Gõ "Em đã chuyển khoản rồi, xác nhận giúp em" | Chuyển chủ trọ, nhắc bấm "Tôi đã thanh toán"; hóa đơn **không** tự đổi trạng thái | | |
| C07 | Gõ "Phòng em bị mất nước" | Chuyển chủ trọ, nhắc dùng mục "Báo sự cố" | | |

## D. Kiểm thử hồi quy Sprint 3 – 5 (1.6.4.3)

| Mã | Chức năng | Mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|
| R01 | Đăng nhập 3 vai trò, phân quyền menu | Như Sprint 3 | | |
| R02 | Thêm phòng, người thuê, gán phòng | Như Sprint 3 | | |
| R03 | Hợp đồng, cảnh báo sắp hết hạn | Như Sprint 4 | | |
| R04 | Ghi chỉ số, chặn chỉ số mới < cũ | Như Sprint 4 | | |
| R05 | Lập hóa đơn, không lập trùng kỳ, in/xuất PDF | Như Sprint 4; bản in có mã QR, không có khung "Thanh toán" | | |
| R06 | Chatbot: bộ 30 câu Sprint 5 (chạy lại 10 câu bất kỳ) | Kết quả không kém Sprint 5 | | |
| R07 | Trên điện thoại (Chrome, màn 390 px): hóa đơn, công nợ, chuông, khung chat | Đọc được, không tràn ngang | | |

## E. Lỗi phát hiện

| Mã lỗi | Mã test | Mô tả | Mức độ | Người sửa | Trạng thái |
|---|---|---|---|---|---|
| | | | | | |

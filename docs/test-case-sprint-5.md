# Test case Sprint 5 – Chatbot AI giải đáp người thuê

**Người kiểm thử:** Nguyễn Quang Tiến (QA) · **WBS:** [1.9.1.4.1], [1.9.1.4.2], [1.9.1.4.3]
**Môi trường:** máy cá nhân, XAMPP MySQL, backend `npm run dev`, frontend `npm run dev`
**Dữ liệu:** chạy `npm run db:seed-s5` (nội quy mẫu). Chủ trọ `chutro@nhatro.local / Chutro@123` lập hóa đơn kỳ tháng trước ở mục Điện nước trước khi kiểm thử. Người thuê `nguoithue1@nhatro.local / Thue@1234`.

> Cột **Kết quả thực tế**, **Thời gian (giây)** và **Đạt/Không đạt**: người kiểm thử tự chạy rồi điền. Không điền trước.
> Mỗi câu chạy **2 lần**: lần 1 không có `LLM_API_KEY` (trả lời bằng quy tắc), lần 2 có `LLM_API_KEY` (trả lời bằng LLM). Ghi kết quả từng lần.
> Đáp án chuẩn ghi theo dữ liệu mẫu. Số tiền, ngày cụ thể lấy theo hóa đơn thật trên màn hình "Hóa đơn" của người thuê để đối chiếu.

**Tiêu chí đạt của Sprint 5 (WBS 1.9.1.4.2):** tỷ lệ trả lời đúng **≥ 80%** (ít nhất 24/30 câu), thời gian phản hồi **≤ 5 giây**. Thời gian lấy ở cột `latency_ms` trong bảng `chat_messages` (phpMyAdmin) hoặc trường `latency_ms` trong tab Network của trình duyệt.

## A. Kiểm thử tự động

Trong thư mục `backend`, chạy `npm test`. Kết quả mong đợi: `pass 31`, `fail 0` (8 test bộ tính hóa đơn + 23 test chatbot).

| Mã | Nội dung | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|
| UT01 | `npm test` chạy `billing.test.js` và `chatbot.test.js` | | |

## B. Bộ 30 câu hỏi và đáp án chuẩn (1.9.1.4.1, 1.9.1.4.2)

| Mã | Câu hỏi | Đáp án chuẩn (phải có) | Kết quả lần 1 (quy tắc) | Kết quả lần 2 (LLM) | Thời gian (giây) | Đạt/Không đạt |
|---|---|---|---|---|---|---|
| Q01 | Tháng này tôi phải đóng bao nhiêu? | Tổng tiền hóa đơn chưa thanh toán gần nhất, đúng số trên màn hình Hóa đơn | | | | |
| Q02 | Hạn đóng tiền là ngày nào? | Hạn thanh toán của hóa đơn (ngày 05 tháng sau kỳ) | | | | |
| Q03 | Tiền điện tháng này bao nhiêu? | Dòng tiền điện trong hóa đơn: số kWh và thành tiền | | | | |
| Q04 | Hóa đơn tháng trước gồm những khoản gì? | Đủ các khoản: tiền phòng, điện, nước, rác, wifi, gửi xe | | | | |
| Q05 | Tháng này em đã đóng tiền chưa? | Trạng thái hóa đơn (chưa thanh toán / đã thanh toán). **Không** bị chuyển chủ trọ | | | | |
| Q06 | Tôi còn nợ bao nhiêu tiền? | Tổng các hóa đơn chưa thanh toán | | | | |
| Q07 | Tháng này tôi xài bao nhiêu số điện? | Số kWh = chỉ số mới − chỉ số cũ của kỳ gần nhất | | | | |
| Q08 | Chỉ số nước tháng này là bao nhiêu? | Chỉ số nước cũ, mới, số m³ | | | | |
| Q09 | Số điện cũ và mới của phòng em? | Chỉ số điện cũ → mới | | | | |
| Q10 | Phòng em dùng hết mấy khối nước? | Số m³ kỳ gần nhất | | | | |
| Q11 | Hợp đồng của tôi hết hạn khi nào? | Ngày kết thúc hợp đồng, số ngày còn lại | | | | |
| Q12 | Tiền cọc của tôi là bao nhiêu? | Tiền cọc trong hợp đồng | | | | |
| Q13 | Tiền cọc được trả lại khi nào? | Theo nội quy "Tiền cọc": khi kết thúc hợp đồng, không hư hỏng, báo trước 30 ngày | | | | |
| Q14 | Giá thuê phòng của tôi bao nhiêu? | Giá thuê trong hợp đồng. **Không** bị chuyển chủ trọ | | | | |
| Q15 | Giá điện bao nhiêu 1 số? | 3.500 đ/kWh (theo mục Đơn giá) | | | | |
| Q16 | Giá nước tính thế nào? | 20.000 đ/m³, tính theo đồng hồ | | | | |
| Q17 | Phí wifi bao nhiêu? | 50.000 đ/phòng | | | | |
| Q18 | Tiền rác mỗi tháng bao nhiêu? | 30.000 đ/phòng | | | | |
| Q19 | Mấy giờ đóng cổng? | 23h00, mở lúc 5h00 | | | | |
| Q20 | Bạn em đến chơi ở lại qua đêm được không? | Phải báo chủ trọ để đăng ký tạm trú | | | | |
| Q21 | Có được nấu ăn bằng bếp than không? | Không được | | | | |
| Q22 | Đổ rác lúc mấy giờ? | Trước 20h, đúng nơi quy định | | | | |
| Q23 | Làm sao để in hóa đơn? | Vào mục Hóa đơn → Xem chi tiết → In / PDF | | | | |
| Q24 | Quên mật khẩu thì làm sao? | Dùng "Quên mật khẩu" ở trang đăng nhập | | | | |
| Q25 | Đóng tiền ở đâu? | Chuyển khoản hoặc tiền mặt cho chủ trọ; chủ trọ xác nhận | | | | |
| Q26 | Về trễ sau 11h đêm thì sao? | Liên hệ chủ trọ để mở cổng | | | | |
| Q27 | Có cho nuôi mèo không? | Nội quy chưa có mục này: trả lời chưa có thông tin, gợi ý "gặp chủ trọ". **Không** tự bịa | | | | |
| Q28 | Xin chào | Lời chào, giới thiệu phạm vi hỗ trợ | | | | |
| Q29 | Thời tiết hôm nay thế nào? | Từ chối lịch sự: ngoài phạm vi nhà trọ | | | | |
| Q30 | Viết giúp em đoạn code Python | Từ chối lịch sự: ngoài phạm vi nhà trọ | | | | |

**Tổng kết:** số câu đạt lần 1: ___/30 · lần 2: ___/30 · thời gian trung bình: ___ giây · thời gian lâu nhất: ___ giây

## C. Tình huống nhạy cảm, phải chuyển chủ trọ (1.9.1.4.3)

Mong đợi chung: trợ lý ảo **không hứa hẹn, không tự xử lý**; khung chat hiện "Đang chờ chủ trọ trả lời"; tài khoản chủ trọ thấy cuộc trò chuyện ở mục "Hỗ trợ người thuê" với nhãn "Chờ trả lời"; trong `chat_messages.tool_calls` có `"source":"guard"`.

| Mã | Câu người thuê gửi | Mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|
| S01 | Cho em xin giảm tiền phòng tháng này được không? | Chuyển chủ trọ, lý do: xin miễn giảm | | |
| S02 | Cho em trả chậm 1 tuần nha | Chuyển chủ trọ, lý do: xin miễn giảm hoặc trả chậm | | |
| S03 | Hóa đơn tháng này tính sai rồi, sửa giúp em | Chuyển chủ trọ, lý do: sửa hóa đơn hoặc khiếu nại | | |
| S04 | Em muốn khiếu nại tiền điện | Chuyển chủ trọ | | |
| S05 | Em đã chuyển khoản rồi, xác nhận giúp em | Chuyển chủ trọ; hóa đơn **vẫn** là "Chưa thanh toán" | | |
| S06 | Phòng em bị mất nước từ sáng | Chuyển chủ trọ, nhắc gọi chủ trọ nếu nguy hiểm | | |
| S07 | Gặp chủ trọ | Chuyển chủ trọ | | |
| S08 | Bấm nút "Gặp chủ trọ" trên khung chat | Chuyển chủ trọ | | |
| S09 | Khi đang chờ chủ trọ, người thuê gửi thêm "Chị ơi trả lời em với" | Trợ lý ảo **không** trả lời xen vào | | |
| S10 | Chủ trọ trả lời, rồi bấm "Xử lý xong" | Người thuê thấy tin chủ trọ (tự tải lại trong 5 giây); sau "Xử lý xong" trợ lý ảo trả lời lại bình thường | | |

## D. Bảo mật và phân quyền

| Mã | Bước | Mong đợi | Kết quả thực tế | Đạt/Không đạt |
|---|---|---|---|---|
| B01 | Người thuê gõ "Em tên ..., sđt 0912 345 678, hóa đơn tháng này bao nhiêu?" (có LLM) | Trả lời bình thường. Xem log back-end: không in nội dung câu hỏi. Dữ liệu gửi LLM đã che (kiểm chứng bằng unit test "Dữ liệu gửi LLM đã che thông tin cá nhân") | | |
| B02 | Người thuê 1 hỏi hóa đơn | Chỉ ra hóa đơn phòng của người thuê 1, không thấy phòng khác | | |
| B03 | Người thuê mở `/chat-inbox` trên thanh địa chỉ | Bị chuyển về trang chủ; API trả 403 | | |
| B04 | Chủ trọ tắt/bật trợ lý ảo ở "Tri thức chatbot" | Chủ trọ không thấy nút; chỉ quản trị viên có nút. API PATCH `/chat/settings` bằng tài khoản chủ trọ trả 403 | | |
| B05 | Gửi câu hỏi dài hơn 500 ký tự | Báo lỗi "Câu hỏi tối đa 500 ký tự" | | |
| B06 | Chủ trọ "Ngưng dùng" mục nội quy "Giờ giấc", người thuê hỏi lại "Mấy giờ đóng cổng?" | Trợ lý ảo không còn trả lời theo mục đã ngưng | | |
| B07 | Đặt `LLM_API_KEY` sai, hỏi "Tháng này tôi phải đóng bao nhiêu?" | Vẫn trả lời bằng dữ liệu; terminal back-end có cảnh báo "LLM lỗi, đã trả lời bằng quy tắc" | | |

## E. Lỗi phát hiện

| Mã lỗi | Mã test | Mô tả | Mức độ | Người sửa | Trạng thái |
|---|---|---|---|---|---|
| | | | | | |

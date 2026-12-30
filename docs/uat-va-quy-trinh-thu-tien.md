# Quy trình thu tiền hằng tháng và kịch bản UAT – Sprint 6

**WBS:** [1.6.2.5] Quy trình thu tiền hằng tháng (Thế) · [1.6.5.1] Kịch bản UAT (Nhựt)

## 1. Quy trình thu tiền hằng tháng cho chủ trọ

Quy trình này cũng hiện ở đầu trang **Công nợ** của ứng dụng.

| Bước | Ai làm | Khi nào | Thao tác trên ứng dụng |
|---|---|---|---|
| 1. Ghi chỉ số | Chủ trọ | Ngày 1–2 mỗi tháng | Điện nước → nhập chỉ số mới từng phòng (không nhập được số nhỏ hơn kỳ trước) |
| 2. Lập hóa đơn, gửi thông báo | Chủ trọ | Ngay sau bước 1 | Hóa đơn → Lập hóa đơn tháng, để tick "Gửi email và thông báo". Người thuê nhận email + thông báo trong ứng dụng |
| 3. Thanh toán | Người thuê | Trước hạn (ngày đóng tiền trong hợp đồng) | Mở hóa đơn → quét mã VietQR (số tiền, nội dung điền sẵn) hoặc đóng tiền mặt → bấm "Tôi đã thanh toán" |
| 4. Xác nhận đã thu | Chủ trọ | Khi nhận thông báo "báo đã thanh toán" | Kiểm tra tài khoản ngân hàng theo nội dung `TT <phòng> T<tháng> <năm>` → Công nợ → "Đã thu", hoặc "Chưa nhận" kèm lý do |
| 5. Nhắc nợ | Hệ thống, chủ trọ | Tự động mỗi ngày | Tự nhắc trước hạn 2 ngày và mỗi ngày khi quá hạn. Chủ trọ bấm "Nhắc" hoặc "Nhắc nợ ngay" khi cần |

Quy tắc: chỉ chủ trọ được đổi hóa đơn sang "Đã thanh toán". Người thuê báo đã trả, chatbot cũng không xác nhận thay.

## 2. Kịch bản UAT tại nhà trọ

**Thời gian dự kiến:** Sprint 7 · **Người tham gia:** chủ nhà trọ, tối thiểu [số] người thuê · **Điều phối:** Nhựt · **Ghi nhận:** Tiến
**Chuẩn bị:** bản chạy trên máy nhóm hoặc VPS, tài khoản cho chủ trọ và từng người thuê, phiếu ghi nhận in sẵn. Dùng dữ liệu thật của nhà trọ **chỉ khi chủ trọ đồng ý**; không đưa dữ liệu thật lên GitHub hay báo cáo.

| Mã | Người dùng | Nhiệm vụ giao (không hướng dẫn từng bước) | Tiêu chí đạt | Kết quả | Góp ý |
|---|---|---|---|---|---|
| U01 | Chủ trọ | Nhập chỉ số điện nước tháng này cho 3 phòng | Tự làm được trong 5 phút | | |
| U02 | Chủ trọ | Lập hóa đơn tháng và gửi cho người thuê | Hóa đơn đúng số tiền chủ trọ tự tính | | |
| U03 | Người thuê | Tìm hóa đơn tháng này và cho biết phải trả bao nhiêu | Tự tìm được trong 2 phút | | |
| U04 | Người thuê | Quét mã QR bằng app ngân hàng (không chuyển tiền thật nếu không muốn) | App ngân hàng hiện đúng số tiền, nội dung | | |
| U05 | Người thuê | Báo đã thanh toán | Tự làm được | | |
| U06 | Chủ trọ | Xác nhận đã thu cho người thuê ở U05 | Tự tìm được ở mục Công nợ | | |
| U07 | Người thuê | Báo một sự cố trong phòng | Tự làm được | | |
| U08 | Người thuê | Hỏi chatbot 3 câu tự nghĩ về hóa đơn, nội quy | Trả lời đúng ít nhất 2/3 câu | | |
| U09 | Chủ trọ | Trả lời một tin nhắn được chatbot chuyển tiếp | Tự làm được | | |
| U10 | Tất cả | Chấm mức hài lòng 1–5 và ghi điều muốn sửa | Trung bình ≥ 4 | | |

Sau buổi UAT: Nhựt tổng hợp góp ý thành mục trên Jira (Product Backlog), Thế đưa vào Sprint Planning Sprint 7–8.

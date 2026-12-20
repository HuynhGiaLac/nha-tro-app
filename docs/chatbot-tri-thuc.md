# Tri thức và kịch bản hội thoại của chatbot – Sprint 5

**WBS:** [1.9.1.1.1] Chuẩn hóa tài liệu, [1.9.1.1.2] Kịch bản hội thoại mẫu
**Phụ trách:** Võ Minh Nhựt (nội dung), chủ trọ duyệt
**Code tương ứng:** `backend/src/chatbot/knowledge.js`, `backend/src/chatbot/guard.js`

## 1. Nguồn tri thức chatbot được dùng

| Nguồn | Lấy từ đâu | Ai cập nhật | Ghi chú |
|---|---|---|---|
| Hóa đơn, các khoản, hạn thanh toán | Bảng `invoices`, `invoice_items` | Chủ trọ lập hóa đơn | Chỉ hóa đơn phòng của người thuê đang hỏi |
| Chỉ số điện nước | Bảng `meter_readings` | Chủ trọ ghi chỉ số | 2 kỳ gần nhất |
| Hợp đồng, tiền cọc, giá thuê | Bảng `contracts` | Chủ trọ | Hợp đồng đang hiệu lực của phòng |
| Đơn giá điện nước, phí dịch vụ | Bảng `utility_prices`, `service_fees` | Chủ trọ (mục Đơn giá) | Đơn giá đang áp dụng |
| Nội quy | Bảng `house_rules`, **chỉ mục "Đã duyệt"** | Chủ trọ (mục Tri thức chatbot) | Mỗi nhà trọ một bộ |
| Câu hỏi thường gặp về cách dùng app | `knowledge.js` (biến `FAQ`) | Nhóm phát triển | Dùng chung mọi nhà trọ |

Chatbot **không** dùng: thông tin cá nhân của người thuê khác, số CCCD, số điện thoại, ngày sinh, quê quán.

## 2. Nội quy mẫu (đã chuẩn hóa, nạp bằng `npm run db:seed-s5`)

Quy tắc viết: mỗi mục một chủ đề, câu ngắn, có con số cụ thể (giờ, ngày, số tiền), không ghi thông tin cá nhân.

| Tiêu đề | Nội dung |
|---|---|
| Giờ giấc | Cổng đóng lúc 23h00 và mở lúc 5h00. Về sau 23h liên hệ chủ trọ để mở cổng. |
| Hạn đóng tiền | Tiền phòng và điện nước đóng trước ngày 5 hằng tháng. Trễ quá ngày 10 chủ trọ sẽ liên hệ nhắc. |
| Khách đến chơi | Khách ở lại qua đêm phải báo chủ trọ để đăng ký tạm trú theo quy định. |
| Tiền cọc | Tiền cọc bằng 1 tháng tiền phòng, hoàn trả khi kết thúc hợp đồng nếu không hư hỏng tài sản và báo trước 30 ngày. |
| Vệ sinh và an toàn | Không nấu ăn bằng bếp than; bỏ rác đúng nơi quy định trước 20h; không để xe ở lối thoát hiểm. |

Chủ trọ cần xem lại và sửa cho đúng nhà trọ của mình trước khi dùng thật.

## 3. Câu hỏi thường gặp (FAQ chung)

| Chủ đề | Câu trả lời |
|---|---|
| Cách xem hóa đơn | Vào mục "Hóa đơn", bấm "Xem chi tiết" để xem từng khoản, in hoặc lưu PDF. |
| Cách tính tiền điện nước | Tiền điện = (chỉ số mới − chỉ số cũ) × giá điện. Nước theo đồng hồ hoặc theo đầu người tùy nhà trọ. |
| Cách thanh toán | Chuyển khoản hoặc tiền mặt cho chủ trọ; chủ trọ xác nhận thì hóa đơn chuyển "Đã thanh toán". QR có ở Sprint 6. |
| Đổi, quên mật khẩu | Bấm tên ở góc trên để đổi; quên thì dùng "Quên mật khẩu" ở trang đăng nhập. |

## 4. Kịch bản hội thoại mẫu

**Mở đầu:** khung chat hiện câu chào và 6 câu gợi ý: "Tháng này tôi phải đóng bao nhiêu?", "Hạn đóng tiền là ngày nào?", "Tháng này tôi xài bao nhiêu số điện?", "Mấy giờ đóng cổng?", "Tiền cọc được trả lại khi nào?", "Gặp chủ trọ".

**Ví dụ 1 – tra cứu hóa đơn**
> Người thuê: Tháng này tôi phải đóng bao nhiêu?
> Trợ lý ảo: Hóa đơn tháng 11/2026 phòng P101: tổng 3.180.000 đ, hạn thanh toán 05/12/2026, chưa thanh toán. Gồm: tiền phòng 2.500.000 đ; tiền điện 120 kWh 420.000 đ; ...

**Ví dụ 2 – nội quy**
> Người thuê: Mấy giờ đóng cổng?
> Trợ lý ảo: Cổng đóng lúc 23h00 và mở lúc 5h00. Về sau 23h liên hệ chủ trọ để mở cổng.

**Ví dụ 3 – không có thông tin**
> Người thuê: Có cho nuôi mèo không?
> Trợ lý ảo: Xin lỗi, mình chưa có thông tin để trả lời câu này... Bạn gõ "gặp chủ trọ" nếu muốn chủ trọ trả lời.

**Ví dụ 4 – ngoài phạm vi**
> Người thuê: Thời tiết hôm nay thế nào?
> Trợ lý ảo: Câu hỏi này nằm ngoài phạm vi nhà trọ nên mình không trả lời được...

## 5. Tình huống phải chuyển chủ trọ (trợ lý ảo không tự xử lý)

| Tình huống | Ví dụ câu người thuê | Câu trả lời của trợ lý ảo |
|---|---|---|
| Xin miễn giảm, giảm giá, trả chậm, khất nợ | "Cho em xin giảm tiền phòng", "Cho em trả chậm 1 tuần" | Chỉ chủ trọ quyết định được, đã chuyển cho chủ trọ |
| Đòi sửa hóa đơn, chỉ số; khiếu nại | "Hóa đơn tính sai rồi", "Em muốn khiếu nại tiền điện" | Không sửa được hóa đơn, đã chuyển chủ trọ kiểm tra |
| Báo đã chuyển khoản, nhờ xác nhận | "Em đã chuyển khoản rồi, xác nhận giúp em" | Chỉ chủ trọ xác nhận được sau khi kiểm tra tiền |
| Báo sự cố | "Phòng em bị mất nước", "Bị chập điện" | Đã chuyển chủ trọ; nguy hiểm thì ngắt cầu dao, gọi chủ trọ hoặc 114 |
| Muốn gặp người thật | "Gặp chủ trọ", bấm nút "Gặp chủ trọ" | Đã chuyển cuộc trò chuyện cho chủ trọ |

Sau khi chuyển: chủ trọ nhận thông báo, trả lời ở mục "Hỗ trợ người thuê". Trong lúc chờ, trợ lý ảo không trả lời xen vào. Chủ trọ bấm "Xử lý xong" thì trợ lý ảo hoạt động lại.

Lưu ý: câu hỏi tra cứu như "Tháng này em **đã đóng tiền chưa**?" **không** bị chuyển; trợ lý ảo trả lời trạng thái hóa đơn.

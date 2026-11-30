# Phân tích làm hay mua (Make or Buy)

**Người lập:** Lê Văn Phúc (Backend Developer)
**Ngày:** [ĐIỀN]
**Ngân sách theo WBS:** dịch vụ LLM 800.000 đ; VPS và tên miền 750.000 đ

Giá các dịch vụ thay đổi thường xuyên. Phúc tra giá trên trang chính thức
của từng nhà cung cấp tại ngày lập và ghi vào các ô [ĐIỀN].

## 1. Chatbot AI: tự triển khai mô hình hay mua dịch vụ API?

| Tiêu chí | Tự triển khai mô hình mở (Ollama) | Mua API LLM (Gemini / OpenAI / Claude) |
|---|---|---|
| Chi phí ban đầu | Cần máy có GPU hoặc VPS cấu hình cao: [ĐIỀN giá] | Gần như 0, trả theo lượng dùng |
| Chi phí vận hành 1 tháng (ước ~1.000 câu hỏi) | Tiền máy chủ chạy liên tục: [ĐIỀN] | [ĐIỀN theo bảng giá token] |
| Chất lượng tiếng Việt | Mô hình nhỏ trả lời kém hơn | Tốt |
| Hỗ trợ tool calling (tra hóa đơn qua API) | Hạn chế, phải tự xử lý nhiều | Có sẵn |
| Thời gian tích hợp | 15 – 20 giờ | 5 – 8 giờ |
| Rủi ro | Máy chủ yếu, phản hồi chậm hơn 5 giây | Lộ dữ liệu khi gửi lên dịch vụ → xử lý bằng ẩn danh dữ liệu |

**Quyết định:** MUA dịch vụ API LLM ([ĐIỀN tên dịch vụ chọn]).
**Lý do:** chất lượng tiếng Việt tốt, có sẵn tool calling, tích hợp nhanh, phù hợp 8 tuần; chi phí nằm trong ngân sách 800.000 đ. Rủi ro lộ dữ liệu được giảm bằng cách không gửi họ tên, số điện thoại, CCCD lên dịch vụ.

## 2. Máy chủ triển khai: thuê VPS hay dùng hosting miễn phí?

| Tiêu chí | Thuê VPS | Hosting / nền tảng miễn phí |
|---|---|---|
| Chi phí | [ĐIỀN giá/tháng] | 0 đ |
| Chạy Node.js + MySQL cùng chỗ | Được | Thường phải tách nhiều dịch vụ |
| Giới hạn | Không | Tạm ngủ khi không dùng, giới hạn dung lượng, có thể ngừng gói miễn phí |
| Phù hợp demo, UAT với chủ trọ | Ổn định | Dễ chậm, gián đoạn |

**Quyết định:** THUÊ VPS ([ĐIỀN nhà cung cấp, cấu hình]).

## 3. Tên miền
- Lựa chọn: [ĐIỀN, ví dụ nhatro-nhom10.id.vn]
- Giá năm đầu: [ĐIỀN]
- Lý do: có tên miền thì cấu hình được HTTPS miễn phí, người dùng cài được app lên máy.

## 4. Tổng chi phí mua sắm
| Hạng mục | Ngân sách WBS | Dự kiến thực tế |
|---|---|---|
| Dịch vụ LLM | 800.000 đ | [ĐIỀN] |
| VPS + tên miền | 750.000 đ | [ĐIỀN] |
| Tổng | 1.550.000 đ | [ĐIỀN] |

Người lập: Lê Văn Phúc


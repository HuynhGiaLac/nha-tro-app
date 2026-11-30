==================== PHÚC: docs/phan-tich-lam-hay-mua.md ====================
# Phân tích làm hay mua (Make or Buy)

**Người lập:** Lê Văn Phúc (Backend Developer)
**Ngày:** 30/11/2026
**Ngân sách theo WBS:** dịch vụ LLM 800.000 đ; VPS và tên miền 750.000 đ

Giá các dịch vụ thay đổi thường xuyên. Phúc tra giá trên trang chính thức
của từng nhà cung cấp tại ngày lập và ghi vào các ô [ĐIỀN].

## 1. Chatbot AI: tự triển khai mô hình hay mua dịch vụ API?

| Tiêu chí | Tự triển khai mô hình mở (Ollama) | Mua API LLM (Gemini / OpenAI / Claude) |
|---|---|---|
| Chi phí ban đầu | Cần máy có GPU hoặc VPS cấu hình cao: chi phí cao, vượt ngân sách dự án | Gần như 0, trả theo lượng dùng |
| Chi phí vận hành 1 tháng (ước ~1.000 câu hỏi) | Tiền máy chủ chạy liên tục: vẫn phải trả hằng tháng, cao | 0 đ (gói miễn phí Gemini API đủ cho demo, UAT) |
| Chất lượng tiếng Việt | Mô hình nhỏ trả lời kém hơn | Tốt |
| Hỗ trợ tool calling (tra hóa đơn qua API) | Hạn chế, phải tự xử lý nhiều | Có sẵn |
| Thời gian tích hợp | 15 – 20 giờ | 5 – 8 giờ |
| Rủi ro | Máy chủ yếu, phản hồi chậm hơn 5 giây | Lộ dữ liệu khi gửi lên dịch vụ → xử lý bằng ẩn danh dữ liệu |

**Quyết định:** MUA dịch vụ API LLM (Google Gemini API – gói miễn phí).
**Lý do:** chất lượng tiếng Việt tốt, có sẵn tool calling, tích hợp nhanh, phù hợp 8 tuần; chi phí nằm trong ngân sách 800.000 đ. Rủi ro lộ dữ liệu được giảm bằng cách không gửi họ tên, số điện thoại, CCCD lên dịch vụ.

## 2. Máy chủ triển khai: thuê VPS hay dùng hosting miễn phí?

| Tiêu chí | Thuê VPS | Hosting / nền tảng miễn phí |
|---|---|---|
| Chi phí | Khoảng 60.000 – 125.000 đ/tháng | 0 đ |
| Chạy Node.js + MySQL cùng chỗ | Được | Thường phải tách nhiều dịch vụ |
| Giới hạn | Không | Tạm ngủ khi không dùng, giới hạn dung lượng, có thể ngừng gói miễn phí |
| Phù hợp demo, UAT với chủ trọ | Ổn định | Dễ chậm, gián đoạn |

**Quyết định:** THUÊ VPS (gói thấp nhất 1 vCPU, 1 GB RAM, khoảng 30 GB SSD; chỉ thuê 2 tháng cho Sprint 7, 8 và buổi bảo vệ).

## 3. Tên miền
- Lựa chọn: nhatro-nhom10.id.vn
- Giá năm đầu: 0 đ (miễn phí cho công dân Việt Nam từ đủ 18 đến đủ 23 tuổi)
- Lý do: có tên miền thì cấu hình được HTTPS miễn phí, người dùng cài được app lên máy.

## 4. Tổng chi phí mua sắm
| Hạng mục | Ngân sách WBS | Dự kiến thực tế |
|---|---|---|
| Dịch vụ LLM | 800.000 đ | 0 đ |
| VPS + tên miền | 750.000 đ | Khoảng 120.000 – 250.000 đ (VPS 2 tháng; tên miền 0 đ) |
| Tổng | 1.550.000 đ | Khoảng 120.000 – 250.000 đ |

Người lập: Lê Văn Phúc

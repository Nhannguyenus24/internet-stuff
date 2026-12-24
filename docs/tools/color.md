# Màu sắc

Các công cụ chọn màu, đổi mã màu, tạo gradient và bóng đổ CSS, kiểm tra độ tương phản. Tất cả chạy trên máy bạn, kể cả khi lấy màu từ ảnh.

## Chọn màu

`/color/picker` · 🔒 Chạy trên máy bạn

Chọn màu bằng bảng màu, ống hút hoặc từ một ảnh, rồi lấy mã HEX, RGB, HSL, HSV và CMYK.

**Cách dùng**
1. Kéo trên bảng màu, hoặc gõ mã vào ô **Mã màu (hex, rgb, hsl)**.
2. Hoặc bấm **Hút màu trên màn hình**, hay **Lấy màu từ ảnh** rồi bấm vào một điểm trên ảnh.
3. Bấm nút chép cạnh mã cần dùng.

**Tuỳ chọn:** dải **Sáng dần → tối dần** cho các sắc độ của màu đang chọn; bấm **Lưu màu này** để giữ lại.

**Lưu ý:** ống hút toàn màn hình chỉ có trên trình duyệt hỗ trợ, như Chrome và Edge trên máy tính. Trang nhớ 16 màu gần nhất trong trình duyệt này; màu lấy bằng ống hút hoặc từ ảnh được lưu tự động. Mã HSV và CMYK không kèm độ trong suốt.

## HEX ↔ RGB ↔ HSL

`/color/convert` · 🔒 Chạy trên máy bạn

Đổi mã màu giữa HEX, RGB, HSL, HSV và CMYK. Sửa một ô, các ô còn lại tự đổi theo.

**Cách dùng**
1. Gõ hoặc dán mã vào ô bất kỳ, ví dụ `#ff8800` hoặc `255, 136, 0`.
2. Hoặc bấm ô màu để chọn bằng bảng màu của hệ thống.
3. Bấm nút chép ở cuối ô cần lấy.

**Tuỳ chọn:** thanh **Độ đục (alpha)** từ 0 đến 100%. HEX nhận 3, 4, 6 hoặc 8 chữ số; RGB và HSL nhận cả cú pháp dấu phẩy lẫn dấu cách.

**Lưu ý:** HSV và CMYK không mang độ trong suốt. CMYK được tính bằng công thức, không theo hồ sơ màu của máy in, nên chỉ để tham khảo khi in ấn. Số hiển thị được làm tròn, đổi qua lại nhiều lần có thể lệch nhẹ.

## Tạo gradient

`/color/gradient` · 🔒 Chạy trên máy bạn

Dựng dải chuyển màu với số điểm màu tuỳ ý, rồi chép CSS hoặc tải thành ảnh nền.

**Cách dùng**
1. Bấm một mẫu có sẵn, hoặc chọn kiểu **Thẳng**, **Toả tròn**, **Hình nón**.
2. Đổi màu và kéo vị trí từng điểm; bấm **Thêm điểm màu** nếu cần.
3. Chép đoạn ở ô **CSS**, hoặc nhập **Rộng**, **Cao** rồi bấm **Tải PNG**.

**Tuỳ chọn:** **Góc** 0–360° cho kiểu thẳng và hình nón; mỗi màu có thể trong suốt, ví dụ gõ `#11182700`; ảnh mặc định 1200×630 px.

**Lưu ý:** phải có ít nhất 2 điểm màu. Ảnh PNG mỗi cạnh từ 1 đến 8192 px. Kiểu toả tròn luôn là hình tròn, tâm ở giữa.

## Kiểm tra độ tương phản

`/color/contrast` · 🔒 Chạy trên máy bạn

Đo tỉ lệ tương phản giữa màu chữ và màu nền theo WCAG 2.x, để biết chữ có đủ dễ đọc hay không.

**Cách dùng**
1. Nhập **Màu chữ** và **Màu nền**.
2. Đọc **Tỉ lệ tương phản** và kết quả AA, AAA cho chữ thường, chữ lớn, thành phần giao diện.
3. Nếu chưa đạt, bấm **Dùng** ở một màu trong **Gợi ý màu gần nhất đạt chuẩn**.

**Tuỳ chọn:** nút mũi tên hai chiều để đổi chỗ màu chữ và màu nền; màu chữ có thể bán trong suốt, khi đó được trộn lên nền trước khi đo.

**Lưu ý:** chữ thường cần 4,5:1 cho AA và 7:1 cho AAA; chữ lớn cần 3:1 và 4,5:1. Tỉ lệ hiển thị được cắt bớt chứ không làm tròn lên. Gợi ý chỉ đổi độ sáng, giữ nguyên sắc độ.

## Lấy bảng màu từ ảnh

`/color/image-palette` · 🔒 Chạy trên máy bạn

Tìm các màu chủ đạo trong ảnh kèm tỉ lệ phần trăm, rồi xuất thành mã để dùng cho website hoặc thiết kế.

**Cách dùng**
1. Thả một ảnh vào khung **Kéo thả một ảnh vào đây**, hoặc dán bằng Ctrl+V.
2. Kéo **Số màu** từ 3 đến 12 (mặc định 6).
3. Chép mã HEX, RGB, HSL của từng màu, hoặc bấm vào ảnh để lấy màu một điểm.
4. Ở **Xuất bảng màu**, chọn định dạng rồi chép hoặc bấm **Tải file**.

**Tuỳ chọn:** thuật toán **K-means** (mặc định) hoặc **Median cut**; sắp xếp theo tỉ lệ, độ sáng hoặc sắc độ; xuất CSS, SCSS, JSON, Tailwind v3, Tailwind v4 với **Tên biến** tự đặt.

**Lưu ý:** ảnh được thu nhỏ còn tối đa 256 px mỗi cạnh để phân tích, nên chi tiết màu rất nhỏ có thể bị bỏ qua. Ảnh ít màu có thể cho ít hơn số bạn chọn.

## Tạo box-shadow / border-radius CSS

`/color/box-shadow` · 🔒 Chạy trên máy bạn

Chỉnh bóng đổ và bo góc bằng thanh trượt, xem ngay kết quả rồi chép CSS.

**Cách dùng**
1. Bấm một mẫu như **Mềm**, **Nổi cao**, **Neumorphism**, hoặc tự kéo các thanh trong mục **box-shadow**.
2. Bấm **Thêm lớp** để chồng nhiều bóng; mỗi lớp nằm ở một thẻ riêng.
3. Chỉnh mục **border-radius** theo **Từng góc** hoặc **Blob (elip)**.
4. Chép đoạn ở ô **CSS**.

**Tuỳ chọn:** độ lệch, độ nhoè, độ loang, màu có thể trong suốt, **Bóng lõm vào trong (inset)**; bo góc theo px hoặc %, chung cả 4 góc hoặc riêng từng góc; **Hình ngẫu nhiên** cho kiểu blob.

**Lưu ý:** kích thước, màu hộp và màu nền ở **Hộp xem trước** chỉ để xem, không có trong CSS. Bấm một mẫu sẽ thay toàn bộ các lớp bóng đang chỉnh.

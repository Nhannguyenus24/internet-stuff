# QR & mã vạch

Tạo và đọc mã QR, mã vạch, mã VietQR nhận chuyển khoản. Mọi thứ được tạo và đọc ngay trên máy bạn, không qua máy chủ nào.

## Tạo mã QR

`/qr/generate` · 🔒 Chạy trên máy bạn

Tạo mã QR cho đường dẫn, văn bản, Wi-Fi, danh thiếp, email, SMS hoặc số điện thoại.

**Cách dùng**
1. Chọn **Loại nội dung** và điền các ô hiện ra.
2. Chỉnh kích thước, màu, mức sửa lỗi nếu cần; mã cập nhật ngay.
3. Bấm **PNG** hoặc **SVG** để tải.

**Tuỳ chọn:** **Mức sửa lỗi** L, M, Q, H (mặc định M, 15%); kích thước 128–2048 px (mặc định 512); **Lề trắng** 0–10 ô (mặc định 4); **Màu mã** và **Màu nền**.

**Lưu ý:** nội dung được ghi thẳng vào mã, nên mã không hết hạn nhưng cũng không sửa được sau khi in. Mật khẩu Wi-Fi ai quét cũng đọc được. Nên để mã tối trên nền sáng và lề từ 2 ô trở lên. Nội dung quá dài sẽ báo lỗi; hãy rút gọn hoặc giảm mức sửa lỗi.

## Đọc mã QR

`/qr/read` · 🔒 Chạy trên máy bạn

Đọc nội dung mã QR từ ảnh có sẵn hoặc quét trực tiếp bằng camera.

**Cách dùng**
1. Thả ảnh vào khung **Kéo thả ảnh có mã QR**, hoặc dán ảnh bằng Ctrl/⌘ + V.
2. Hoặc bấm **Quét bằng camera**, cho phép dùng camera và đưa mã vào giữa khung hình.
3. Chép nội dung, hoặc bấm **Mở liên kết** nếu mã là địa chỉ web.

**Lưu ý:** mỗi lần chỉ trả về một mã; camera tự tắt khi đọc được. Mã vạch thường như EAN-13, Code 128 chỉ đọc được trên trình duyệt có sẵn bộ đọc mã (BarcodeDetector); trình duyệt khác chỉ đọc mã QR. Chỉ liên kết http/https mới có nút mở, và nên xem kỹ tên miền trước khi bấm.

## Tạo mã vạch

`/qr/barcode` · 🔒 Chạy trên máy bạn

Tạo mã vạch để dán hàng hoá, kho hàng, vận đơn.

**Cách dùng**
1. Chọn **Định dạng**; dòng gợi ý bên dưới cho biết mã nhận ký tự nào.
2. Nhập **Nội dung**.
3. Chỉnh **Độ rộng vạch**, **Chiều cao**, rồi bấm **PNG** hoặc **SVG**.

**Tuỳ chọn:** Code 128, EAN-13, EAN-8, UPC-A, Code 39, ITF-14, ITF, MSI, Codabar, Pharmacode; bật hoặc tắt **Hiện chữ số bên dưới**. Ảnh PNG được vẽ lớn gấp 3 lần để in nét.

**Lưu ý:** EAN, UPC-A và ITF-14 tự thêm số kiểm tra nếu bạn nhập thiếu chữ số cuối; nhập đủ mà sai thì trang báo số đúng. Code 128 không nhận tiếng Việt có dấu, Code 39 chỉ nhận chữ in hoa. Công cụ chỉ vẽ mã, không cấp mã số hàng hoá.

## Tạo mã VietQR chuyển khoản

`/qr/vietqr` · 🔒 Chạy trên máy bạn

Tạo mã QR nhận tiền theo chuẩn NAPAS VietQR, có thể điền sẵn số tiền và nội dung để người chuyển chỉ cần quét.

**Cách dùng**
1. Chọn **Ngân hàng** (gõ tên, mã viết tắt hoặc BIN để tìm).
2. Chọn **Số tài khoản** hoặc **Số thẻ** rồi nhập số.
3. Điền **Số tiền (tuỳ chọn)** và **Nội dung chuyển khoản (tuỳ chọn)**.
4. Bấm **PNG** để tải, hoặc **Chép chuỗi QR**.

**Tuỳ chọn:** **Tên chủ tài khoản** chỉ in dưới mã để đối chiếu, không nằm trong dữ liệu mã.

**Lưu ý:** nội dung tối đa 25 ký tự, tự bỏ dấu và ký tự đặc biệt. Số tài khoản tối đa 19 ký tự, số thẻ 16–19 chữ số. Trang không kiểm tra tài khoản có thật hay không, nên hãy quét thử và xem tên người nhận. Ngân hàng, số tài khoản và tên được nhớ trong trình duyệt này cho lần sau.

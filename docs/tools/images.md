# Hình ảnh

Các công cụ đổi định dạng, nén, cắt, che, ghép và chỉnh ảnh. Ảnh luôn được xử lý trên máy bạn; vài công cụ dùng AI hoặc nhận dạng chữ phải tải thêm dữ liệu từ bên thứ ba ở lần đầu, có ghi rõ ở từng mục.

## Đổi định dạng ảnh

`/image/convert` · 🔒 Chạy trên máy bạn

Chuyển nhiều ảnh một lượt sang JPG, PNG hoặc WebP (thêm AVIF nếu trình duyệt xuất được). Dùng khi nơi nhận chỉ chấp nhận một định dạng nhất định.

**Cách dùng**
1. Kéo thả ảnh vào khung **Kéo thả ảnh vào đây**.
2. Chọn định dạng ở **Đổi sang**, chỉnh **Chất lượng** nếu cần.
3. Bấm **Đổi sang …**, rồi **Tải về** từng ảnh hoặc **Tải tất cả**.

**Tuỳ chọn:** chất lượng 10–100% (mặc định 85%, PNG không có mức này); màu nền thay cho vùng trong suốt khi xuất JPG; **Thu nhỏ nếu cạnh dài vượt quá** (mặc định 1920 px, tối đa 16384 px).

**Lưu ý:** ảnh HEIC chỉ mở được nếu trình duyệt đọc được định dạng này; nếu báo lỗi, hãy dùng "HEIC sang JPG". Ảnh động chỉ còn một khung hình.

## Đổi kích thước / Cắt ảnh

`/image/resize` · 🔒 Chạy trên máy bạn

Cắt một vùng ảnh rồi xuất ở kích thước theo phần trăm hoặc pixel. Mỗi lần xử lý một ảnh.

**Cách dùng**
1. Thả một ảnh vào khung **Kéo thả một ảnh vào đây**.
2. Kéo trên ảnh để chọn vùng cắt, hoặc chọn sẵn tỉ lệ như 1:1, 4:3, 16:9. Không chọn vùng thì giữ cả ảnh.
3. Ở **Kích thước xuất**, chọn **Theo phần trăm** hoặc **Theo pixel**.
4. Bấm **Xuất ảnh**, rồi **Tải về**.

**Tuỳ chọn:** **Giữ tỉ lệ** khi nhập pixel (bật sẵn); định dạng xuất và chất lượng (mặc định 90%). Ảnh PNG và WebP được chọn sẵn đúng định dạng gốc, loại khác mặc định là JPG.

**Lưu ý:** mỗi cạnh tối đa 16384 px. Xuất JPG thì vùng trong suốt thành nền trắng. Đổi vùng cắt sẽ đặt lại số pixel đã nhập.

## HEIC sang JPG

`/image/heic-to-jpg` · 🔒 Chạy trên máy bạn

Đổi ảnh HEIC/HEIF chụp từ iPhone, iPad sang JPG, PNG hoặc WebP để mở được ở mọi nơi. Trang có bộ giải mã riêng nên không phụ thuộc trình duyệt có đọc được HEIC hay không.

**Cách dùng**
1. Thả các file `.heic` hoặc `.heif` vào khung **Kéo thả ảnh HEIC vào đây**.
2. Chọn định dạng ở **Đổi sang**.
3. Bấm **Chuyển sang …**, rồi **Tải về** hoặc **Tải tất cả (.zip)**.

**Tuỳ chọn:** chất lượng 40–100% cho JPG và WebP, mặc định 90%.

**Lưu ý:** file không phải HEIC/HEIF bị bỏ qua và được liệt kê trong cảnh báo. Đổi thiết lập sau khi đã chuyển thì bấm **Chuyển lại với thiết lập hiện tại**.

## Xoay / lật ảnh

`/image/rotate-flip` · 🔒 Chạy trên máy bạn

Xoay hoặc lật gương nhiều ảnh cùng lúc. Mọi ảnh trong danh sách dùng chung một thiết lập.

**Cách dùng**
1. Thả ảnh vào khung **Kéo thả ảnh vào đây**.
2. Bấm **Trái 90°**, **Phải 90°**, **180°**, **Lật ngang** hoặc **Lật dọc**; ảnh xem trước đổi ngay. Dòng tóm tắt bên dưới ghi hướng lật theo ảnh đang hiển thị.
3. Bấm **Lưu ảnh**, rồi tải từng ảnh hoặc **Tải tất cả (.zip)**.

**Lưu ý:** JPG, PNG và WebP giữ nguyên định dạng, loại khác (GIF, BMP, SVG…) được lưu thành PNG. JPG và WebP bị nén lại ở chất lượng 92%. Không xoay được góc lẻ. Bấm **Đặt lại** để bỏ mọi thay đổi.

## Ảnh sang chữ (OCR)

`/image/ocr` · 🌐 Có kết nối ra ngoài: tải bộ nhận dạng Tesseract và dữ liệu ngôn ngữ từ CDN jsDelivr; ảnh và PDF vẫn ở trên máy bạn

Nhận dạng chữ trong ảnh chụp, ảnh màn hình hoặc PDF scan để chép ra văn bản, có tiếng Việt.

**Cách dùng**
1. Thả ảnh hoặc PDF vào khung **Kéo thả ảnh hoặc PDF vào đây**, hoặc dán ảnh bằng Ctrl/⌘ + V.
2. Ở **Ngôn ngữ trong ảnh**, chọn đúng các ngôn ngữ có trong ảnh (mặc định Việt và Anh).
3. Bấm **Nhận dạng chữ**.
4. Chép kết quả hoặc bấm **Tải .txt**.

**Lưu ý:** dữ liệu tải lần đầu khoảng vài MB mỗi ngôn ngữ. PDF chỉ được đọc 100 trang đầu. Chọn càng ít ngôn ngữ càng nhanh và chính xác. Nếu **Độ tin cậy trung bình** thấp, hãy thử ảnh rõ hơn và soát lại chữ.

## Nén ảnh

`/image/compress` · 🔒 Chạy trên máy bạn

Giảm dung lượng nhiều ảnh bằng cách nén lại ở chất lượng bạn chọn, tiện khi cần gửi hoặc đăng ảnh.

**Cách dùng**
1. Thả ảnh vào khung **Kéo thả ảnh vào đây**.
2. Chọn **Định dạng sau khi nén** và kéo thanh **Chất lượng**.
3. Bấm **Nén ngay**, rồi **Tải về** hoặc **Tải tất cả**.

**Tuỳ chọn:** **Tự động** giữ JPG và WebP, còn PNG và loại khác chuyển sang WebP; chất lượng 10–95% (mặc định 75%); **Thu nhỏ nếu cạnh dài vượt quá** một số pixel.

**Lưu ý:** không có chế độ nén PNG mà vẫn là PNG. Ảnh GIF động chỉ giữ khung đầu. Nếu bản nén không nhỏ hơn, bạn nhận lại đúng file gốc, tức là cả định dạng và kích thước cũng không đổi.

## Xoá nền ảnh

`/image/remove-bg` · 🌐 Có kết nối ra ngoài: tải mô hình AI từ máy chủ IMG.LY (staticimgly.com); ảnh không được gửi đi

Tách người, đồ vật hoặc con vật khỏi nền bằng AI chạy trong trình duyệt, xuất ảnh PNG nền trong suốt.

**Cách dùng**
1. Thả một ảnh vào khung **Kéo thả một ảnh vào đây**.
2. Chọn **Mô hình**, rồi bấm **Xoá nền**.
3. Nếu muốn, bật **Thay bằng nền màu** và chọn màu.
4. Bấm **Tải PNG**.

**Tuỳ chọn:** mô hình **Chuẩn** (đẹp hơn, khoảng 80 MB, mặc định) hoặc **Nhẹ** (khoảng 40 MB).

**Lưu ý:** lần đầu cần mạng để tải mô hình. Mỗi lần chỉ xử lý một ảnh và luôn xuất PNG. Không có công cụ tô sửa lại phần AI tách sai.

## Ảnh sang Base64

`/image/to-base64` · 🔒 Chạy trên máy bạn

Chuyển một ảnh thành chuỗi Base64 để nhúng thẳng vào HTML, CSS hoặc JSON.

**Cách dùng**
1. Thả một ảnh vào khung **Kéo thả một ảnh vào đây**.
2. Chọn dạng kết quả: **Data URI**, **Base64 thuần**, **CSS** hoặc **HTML**.
3. Bấm **Chép kết quả** hoặc **Tải file .txt**.

**Tuỳ chọn:** dạng CSS cho sẵn dòng `background-image`, dạng HTML cho sẵn thẻ `<img>`.

**Lưu ý:** chuỗi Base64 lớn hơn file gốc khoảng 33%, nên chỉ hợp với ảnh nhỏ như biểu tượng. Chuỗi trên 200.000 ký tự chỉ hiện phần đầu trong ô, nhưng nút chép và tải vẫn lấy đủ. Ảnh được mã hoá nguyên vẹn, không nén lại.

## Base64 sang ảnh

`/image/from-base64` · 🔒 Chạy trên máy bạn

Dán chuỗi Base64 hoặc data URI để xem đó là ảnh gì và tải về. Công cụ tự nhận ra PNG, JPG, GIF, WebP, AVIF, BMP, ICO, TIFF và SVG.

**Cách dùng**
1. Dán chuỗi vào ô **Base64 hoặc data URI**; ảnh hiện ra ngay nếu hợp lệ.
2. Chọn định dạng ở **Tải về dưới dạng**.
3. Đặt **Tên file** rồi bấm **Tải về**.

**Tuỳ chọn:** **Gốc** giữ nguyên từng byte; hoặc đổi sang JPG, PNG, WebP (AVIF nếu trình duyệt hỗ trợ) với chất lượng mặc định 90%; **ICO** gồm các cỡ 16, 32, 48, 256 px.

**Lưu ý:** nếu trình duyệt không hiển thị được ảnh thì chỉ tải được file gốc. Xuất JPG thì vùng trong suốt thành nền trắng.

## Tối ưu SVG

`/image/svg-optimize` · 🔒 Chạy trên máy bạn

Làm gọn mã SVG bằng SVGO: bỏ dữ liệu thừa, rút gọn đường vẽ và số thập phân. Hợp với biểu tượng xuất từ phần mềm thiết kế trước khi đưa lên web.

**Cách dùng**
1. Thả file vào khung **Kéo thả file SVG vào đây**, hoặc dán mã vào ô **SVG gốc**.
2. So sánh hai khung **Trước** và **Sau**.
3. Chép mã ở ô **Đã tối ưu** hoặc bấm **Tải về**.

**Tuỳ chọn:** **Tối ưu nhiều lượt** (bật sẵn); **Giữ viewBox** để hình co giãn được (bật sẵn); **Số chữ số thập phân** từ 0 đến 8, mặc định 3.

**Lưu ý:** đặt dưới 2 chữ số thập phân có thể làm hình méo nhẹ. Mỗi lần xử lý một file.

## Tạo file ICO

`/image/ico` · 🔒 Chạy trên máy bạn

Biến một ảnh thành file `.ico` chứa nhiều kích thước, dùng làm favicon hoặc biểu tượng Windows. Cần cả bộ biểu tượng cho website thì dùng "Tạo bộ favicon".

**Cách dùng**
1. Thả một ảnh vào khung **Kéo thả một ảnh vào đây**, nên dùng ảnh vuông.
2. Chọn các cỡ ở **Kích thước có trong file (px)**.
3. Bấm **Tải file .ico**; bấm thêm **Chép thẻ HTML** nếu dùng cho website.

**Tuỳ chọn:** các cỡ 16, 32, 48, 64, 128, 256; mặc định chọn 16, 32, 48. Biểu tượng ứng dụng Windows nên thêm 256.

**Lưu ý:** ảnh không vuông được thu vừa khung, phần thừa để trong suốt. Ảnh gốc nhỏ hơn cỡ lớn nhất sẽ bị phóng to và mờ.

## Phóng to ảnh bằng AI

`/image/upscale` · 🔒 Chạy trên máy bạn

Tăng độ phân giải ảnh lên 2 hoặc 4 lần bằng mô hình Real-ESRGAN, nét hơn kéo giãn thông thường. Hợp với ảnh cũ, ảnh nhỏ.

**Cách dùng**
1. Thả một ảnh vào khung **Kéo thả một ảnh vào đây**.
2. Chọn mức ở **Phóng to**, rồi bấm **Phóng to ảnh**.
3. Kéo thanh trượt để so ảnh gốc với ảnh AI; bật **Xem cỡ thật** để soi chi tiết.
4. Chọn PNG, JPG hoặc WebP rồi bấm **Tải ảnh về**.

**Lưu ý:** lần đầu tải mô hình khoảng 2,4 MB từ chính trang này. Ảnh kết quả tối đa khoảng 16,7 triệu điểm ảnh (4096×4096), nên ảnh lớn có thể không chọn được 4×. Máy không có WebGPU sẽ chạy bằng CPU, có thể mất vài phút. AI tự đoán chi tiết nên chữ nhỏ hoặc khuôn mặt có thể hơi khác.

## Làm ảnh thẻ 3x4, 4x6

`/image/id-photo` · 🌐 Có kết nối ra ngoài: tải mô hình AI từ IMG.LY (staticimgly.com) khi xoá nền; ảnh không được gửi đi

Làm ảnh thẻ, hộ chiếu, visa từ ảnh chân dung: thay nền, căn mặt, xuất ảnh lẻ hoặc tờ in.

**Cách dùng**
1. Thả ảnh vào khung **Kéo thả ảnh chân dung vào đây**.
2. Chọn **Cỡ ảnh**, bấm **Xoá nền**, rồi chọn màu nền.
3. Kéo và phóng to để khớp khung, hoặc bấm **Tự căn khuôn mặt**.
4. Bấm **Tải ảnh thẻ**, hoặc **Tải tờ in JPG** / **Tải tờ in PDF**.

**Tuỳ chọn:** cỡ 2×3, 3×4, 4×6, 3.5×4.5 và 5×5 cm; 300 hoặc 600 DPI; JPG hoặc PNG; giấy 10×15 cm hoặc A4.

**Lưu ý:** mô hình nặng khoảng 40–80 MB. Phải xoá nền trước mới đổi nền và tự căn mặt được. Tờ A4 luôn xuất tối đa 300 DPI. Khi in, chọn tỉ lệ 100%, không chọn "vừa trang".

## Làm đẹp ảnh chụp màn hình

`/image/screenshot-beautifier` · 🔒 Chạy trên máy bạn

Đặt ảnh chụp màn hình lên nền màu, thêm bo góc, bóng đổ và khung cửa sổ để đăng mạng xã hội hoặc chèn vào tài liệu.

**Cách dùng**
1. Thả ảnh vào khung **Kéo thả ảnh chụp màn hình vào đây**, dán bằng Ctrl+V hoặc bấm **Dán ảnh**.
2. Chọn nền ở mục **Nền** và kiểu ở **Khung cửa sổ**.
3. Bấm **Tải PNG** hoặc **Chép ảnh**.

**Tuỳ chọn:** nền gradient, một màu hoặc trong suốt; **Khoảng đệm**, **Bo góc**, **Bóng đổ**; khung macOS hoặc trình duyệt (sửa được địa chỉ hiển thị), màu sáng hoặc tối; tỉ lệ khung hình, có sẵn cỡ 1200×630 cho ảnh chia sẻ link.

**Lưu ý:** chỉ xuất PNG. Nếu trình duyệt chặn đọc bộ nhớ tạm thì dán bằng Ctrl+V (⌘V trên Mac).

## Tạo bộ favicon

`/image/favicon` · 🔒 Chạy trên máy bạn

Tạo trọn bộ biểu tượng cho website từ ảnh, chữ hoặc emoji, kèm mã HTML và file manifest.

**Cách dùng**
1. Chọn **Chữ / emoji** rồi nhập nội dung, hoặc chọn **Từ ảnh** rồi thả ảnh.
2. Chỉnh **Hình nền**, **Màu nền** và khoảng trống, xem ở mục **Xem trước**.
3. Điền **Tên ứng dụng**, **Tên ngắn** và **Màu chủ đề**.
4. Bấm **Tải tất cả (.zip)**, giải nén vào thư mục gốc website và chép đoạn **Dán vào \<head\>**.

**Tuỳ chọn:** phông chữ, chữ đậm, màu chữ; nền trong suốt, vuông, bo góc hoặc tròn; **Thư mục chứa biểu tượng** nếu không để ở gốc.

**Lưu ý:** bộ file gồm `favicon.ico` (16, 32, 48), PNG các cỡ đến 512 px, `apple-touch-icon` và `site.webmanifest`. Biểu tượng iPhone và maskable luôn có nền đục. Nên dùng ảnh từ 512 px trở lên.

## Xoá EXIF & vị trí ảnh

`/image/remove-exif` · 🔒 Chạy trên máy bạn

Xem ảnh đang mang theo thông tin gì (máy chụp, ngày giờ, toạ độ GPS, phần mềm) rồi xoá trước khi đăng hoặc gửi.

**Cách dùng**
1. Thả ảnh vào khung **Kéo thả ảnh vào đây**.
2. Bấm **Xem … thông tin** để đọc chi tiết từng ảnh.
3. Bấm **Xoá siêu dữ liệu**, rồi **Tải về** hoặc **Tải tất cả (.zip)**.

**Tuỳ chọn:** **Giữ hồ sơ màu (ICC)** (bật sẵn); với JPG chụp xoay, chọn **Giữ thẻ hướng xoay**, **Xoay hẳn điểm ảnh** (nén lại 95%) hoặc **Bỏ luôn** (ảnh có thể bị nằm ngang).

**Lưu ý:** JPG, PNG, WebP không bị nén lại, trừ khi chọn **Xoay hẳn điểm ảnh**. Định dạng khác được vẽ lại thành PNG nếu trình duyệt đọc được. Bấm link OpenStreetMap hoặc Google Maps sẽ gửi toạ độ của ảnh tới trang đó.

## Chèn watermark vào ảnh

`/image/watermark` · 🔒 Chạy trên máy bạn

Đóng dấu chữ hoặc logo lên nhiều ảnh cùng lúc, xem trước ngay khi chỉnh.

**Cách dùng**
1. Thả ảnh vào khung **Kéo thả ảnh vào đây**, hoặc dán bằng Ctrl+V.
2. Chọn **Chữ** rồi nhập **Nội dung watermark**, hoặc chọn **Ảnh / logo** rồi bấm **Chọn ảnh**.
3. Chọn **Vị trí** hoặc bấm **Lặp chéo kín ảnh**.
4. Bấm **Đóng dấu ảnh**, rồi tải từng ảnh hoặc **Tải tất cả (.zip)**.

**Tuỳ chọn:** phông, màu, chữ đậm, đổ bóng; kích thước, độ đậm, góc xoay từ −90° đến 90°, cách mép; định dạng xuất **Như ảnh gốc**, JPG, PNG hoặc WebP.

**Lưu ý:** cỡ dấu tính theo cạnh ngắn nên đồng đều giữa ảnh to và nhỏ. Logo nên là PNG nền trong suốt. **Như ảnh gốc** giữ JPG, PNG, WebP; loại khác thành PNG.

## Làm mờ / che vùng ảnh

`/image/blur-regions` · 🔒 Chạy trên máy bạn

Che số tài khoản, khuôn mặt, biển số hay tin nhắn trước khi chia sẻ ảnh.

**Cách dùng**
1. Thả hoặc dán một ảnh vào trang.
2. Kéo trên ảnh để khoanh vùng cần giấu; kéo vùng để dời, kéo chấm ở góc để đổi cỡ.
3. Chọn **Làm mờ**, **Pixel hoá** hoặc **Tô kín**.
4. Bấm **Xuất ảnh**, rồi **Tải về**.

**Tuỳ chọn:** **Độ mạnh** 1–10 (mặc định 5) hoặc **Màu tô**; **Áp dụng cho mọi vùng**; phím Delete để xoá vùng, Ctrl+Z để hoàn tác; xuất PNG, JPG hoặc WebP.

**Lưu ý:** mỗi cạnh ảnh tối đa 12000 px. Vùng che là hình chữ nhật. Ảnh xuất ra được vẽ lại nên không còn EXIF. Với thông tin thật nhạy cảm, **Tô kín** là chắc chắn nhất vì không giữ lại gì của phần bên dưới.

## Ghép ảnh

`/image/collage` · 🔒 Chạy trên máy bạn

Ghép tối đa 20 ảnh thành một theo lưới, dải ngang, dải dọc hoặc bố cục ảnh lớn kèm ảnh nhỏ.

**Cách dùng**
1. Thả ảnh vào khung **Kéo thả ảnh vào đây**, hoặc dán bằng Ctrl+V.
2. Chọn **Bố cục** và **Tỉ lệ khung**.
3. Trên khung xem trước, kéo trong ô để căn ảnh, kéo sang ô khác để đổi chỗ, cuộn chuột để phóng to.
4. Bấm **Xuất ảnh**, rồi **Tải về**.

**Tuỳ chọn:** **Cạnh dài** 200–8000 px (mặc định 2000); **Khoảng cách**, **Bo góc**, **Màu nền**, **Viền ngoài**; **Nền trong suốt** khi xuất PNG hoặc WebP.

**Lưu ý:** bố cục lưới có tối đa 9 ô, ảnh dư hiện mờ trong danh sách và không được dùng. Muốn ghép nhiều hơn, chọn dải ngang hoặc dải dọc. Tỉ lệ **Theo ảnh** chỉ có ở bố cục dải.

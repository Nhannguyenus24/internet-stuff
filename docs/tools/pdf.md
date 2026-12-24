# PDF

Các công cụ nén, ghép, tách, sửa, ký, khoá và chuyển đổi PDF. File được xử lý trong trình duyệt; riêng công cụ OCR cần tải thêm bộ nhận dạng từ bên ngoài.

## Nén PDF

`/pdf/compress` · 🔒 Chạy trên máy bạn

Giảm dung lượng PDF bằng cách hạ độ phân giải và nén lại ảnh bên trong; chữ, font và hình vector giữ nguyên. Nhận cả ảnh: ảnh được đổi thành PDF rồi nén.

**Cách dùng**
1. Thả một hoặc nhiều file PDF, ảnh vào khung.
2. Chọn **Mức nén**, **Dung lượng mục tiêu** hoặc **Tuỳ chỉnh**.
3. Bấm **Nén ngay**, rồi **Tải về** hoặc **Dùng tiếp** để chuyển sang công cụ PDF khác.

**Tuỳ chọn:** bốn mức **Nhẹ**, **Cân bằng** (mặc định, 150 dpi), **Mạnh**, **Tối đa**. **Tuỳ chỉnh** cho đặt 36–300 dpi và chất lượng JPEG 10–95%. Bật **Chuyển sang đen trắng** để giảm thêm.

**Lưu ý:** chế độ mục tiêu chạy lâu hơn và không phải lúc nào cũng đạt. PDF nén không nhỏ hơn thì giữ bản gốc. Không nhận PDF có mật khẩu hay file Office.

## Gộp PDF

`/pdf/merge` · 🔒 Chạy trên máy bạn

Ghép nhiều file PDF thành một theo thứ tự bạn sắp. Dùng khi cần gom hợp đồng và phụ lục, hoặc các bản scan rời, vào một file.

**Cách dùng**
1. Thả các file PDF vào khung; có thể thêm nhiều lần.
2. Kéo thả hoặc bấm mũi tên **Đưa lên**, **Đưa xuống** để sắp thứ tự.
3. Bấm **Gộp … file (… trang)**, rồi **Tải về**.

**Lưu ý:** cần ít nhất 2 file hợp lệ. File hỏng hoặc có mật khẩu sẽ báo lỗi và bị bỏ qua khi gộp; hãy gỡ mật khẩu trước. Công cụ ghép trọn từng file. Muốn chọn hay xen kẽ từng trang thì dùng **Sắp xếp trang PDF**.

## Tách PDF

`/pdf/split` · 🔒 Chạy trên máy bạn

Cắt một PDF thành nhiều file nhỏ theo khoảng trang, theo số trang cố định hoặc mỗi trang một file.

**Cách dùng**
1. Chọn một file PDF.
2. Chọn **Theo khoảng trang**, **Mỗi N trang** hoặc **Từng trang**, rồi điền ô tương ứng.
3. Bấm **Tách PDF**.
4. Bấm **Tải về** ở từng file, hoặc **Tải tất cả (.zip)**.

**Tuỳ chọn:** ở ô **Các khoảng trang**, mỗi khoảng cách nhau bằng dấu phẩy sẽ thành một file, ví dụ `1-3, 5, 8-10`. Gõ `7-` để lấy từ trang 7 đến hết, `-4` để lấy từ đầu đến trang 4.

**Lưu ý:** mỗi lần chỉ tách một file. PDF có mật khẩu phải gỡ mật khẩu trước. Muốn gom nhiều khoảng trang vào cùng một file thì dùng **Trích trang PDF**.

## Xoay PDF

`/pdf/rotate` · 🔒 Chạy trên máy bạn

Xoay tất cả hoặc một số trang theo bội số 90°, hợp với bản scan bị ngang hoặc ngược. Nội dung trang không bị nén lại.

**Cách dùng**
1. Chọn một file PDF.
2. Bấm vào ảnh các trang cần xoay; không chọn trang nào thì áp dụng cho tất cả.
3. Bấm **Trái 90°**, **Phải 90°** hoặc **180°** và xem kết quả ngay trên ảnh thu nhỏ.
4. Bấm **Lưu PDF đã xoay**, rồi **Tải về**.

**Tuỳ chọn:** **Chọn tất cả**, **Bỏ chọn** để đổi nhanh phạm vi; **Đặt lại góc xoay** đưa mọi trang về như ban đầu.

**Lưu ý:** không xoay được góc lẻ để chỉnh trang scan bị nghiêng. PDF có mật khẩu phải gỡ mật khẩu trước.

## Trích trang PDF

`/pdf/extract` · 🔒 Chạy trên máy bạn

Lấy những trang bạn cần thành một PDF mới, theo đúng thứ tự bạn chọn.

**Cách dùng**
1. Chọn một file PDF.
2. Gõ số trang vào ô **Trang cần lấy**, ví dụ `1-3, 5, 8-10`, hoặc bấm vào ảnh các trang.
3. Bấm **Trích … trang**, rồi **Tải về**.

**Tuỳ chọn:** **Sắp theo thứ tự gốc** xếp lại các trang đã chọn theo số trang. Gõ khoảng ngược như `5-2` để lấy trang theo thứ tự đảo.

**Lưu ý:** thứ tự gõ hoặc bấm chính là thứ tự trong file mới. Trang gõ lặp lại chỉ được lấy một lần. PDF có mật khẩu phải gỡ mật khẩu trước.

## Chèn watermark PDF

`/pdf/watermark` · 🔒 Chạy trên máy bạn

Đóng dấu chữ (“BẢN NHÁP”, tên công ty…) hoặc logo lên các trang PDF, có xem trước.

**Cách dùng**
1. Chọn một file PDF.
2. Chọn **Chữ** rồi nhập nội dung, hoặc chọn **Ảnh / logo** rồi bấm **Chọn ảnh**.
3. Chỉnh cỡ, độ đậm, góc xoay, vị trí và nhìn phần **Xem trước**.
4. Bấm **Chèn watermark**, rồi **Tải về**.

**Tuỳ chọn:** vị trí gồm **Giữa trang**, **Lặp kín trang** và bốn góc. **Áp dụng cho trang** để trống là tất cả trang. Chữ có cỡ 8–200 pt, đổi màu và **Chữ đậm** được; logo rộng 5–100% trang.

**Lưu ý:** chữ được chèn dưới dạng ảnh để hiện đủ dấu tiếng Việt, nên không tìm hay chép được. Logo nên là PNG nền trong suốt.

## PDF sang JPG / PNG

`/pdf/to-image` · 🔒 Chạy trên máy bạn

Chuyển từng trang PDF thành một ảnh JPG hoặc PNG, tiện để gửi qua chat hay chèn vào tài liệu khác.

**Cách dùng**
1. Chọn một file PDF.
2. Chọn **Định dạng**, **Độ phân giải** và **Trang** (**Tất cả** hoặc **Chọn trang**).
3. Bấm **Chuyển … trang sang JPG** (hoặc PNG).
4. Tải từng ảnh, hoặc bấm **Tải tất cả (.zip)**.

**Tuỳ chọn:** 72, 150 (mặc định) hoặc 300 DPI. JPG có thêm **Chất lượng JPG** 40–100%, mặc định 85%.

**Lưu ý:** 300 DPI hợp để in nhưng file lớn. Tài liệu dài có thể bấm **Dừng** giữa chừng, các ảnh đã xong vẫn tải được. PDF có mật khẩu phải gỡ mật khẩu trước.

## Ảnh sang PDF

`/pdf/from-image` · 🔒 Chạy trên máy bạn

Ghép ảnh JPG, PNG, WebP, GIF, BMP… thành một file PDF, mỗi ảnh một trang. Hợp để gom ảnh chụp giấy tờ, hoá đơn.

**Cách dùng**
1. Thả ảnh vào khung; có thể thêm nhiều lần.
2. Kéo thả hoặc dùng mũi tên để đổi thứ tự trang.
3. Chọn **Khổ giấy**, **Hướng giấy** và **Lề**.
4. Bấm **Tạo PDF (… trang)**, rồi **Tải về**.

**Tuỳ chọn:** khổ **A4** (mặc định), **Letter** hoặc **Vừa khít ảnh**. Hướng **Tự động theo ảnh**, **Dọc** hoặc **Ngang**. Lề **Không lề**, **Lề nhỏ** (mặc định) hoặc **Lề lớn**.

**Lưu ý:** với A4 và Letter, ảnh lớn được thu cho vừa trang nhưng ảnh nhỏ không bị phóng to. Ảnh mà trình duyệt không đọc được sẽ làm cả lần tạo báo lỗi kèm tên file; hãy bỏ ảnh đó rồi thử lại.

## PDF sang Word

`/pdf/to-word` · 🔒 Chạy trên máy bạn

Lấy phần chữ trong PDF và dựng lại thành file .docx sửa được. Dùng khi cần nội dung để soạn lại, không phải để giữ y hệt bố cục.

**Cách dùng**
1. Thả một hoặc nhiều file PDF.
2. Bật hoặc tắt **Giữ ngắt trang như trong PDF** (mặc định bật).
3. Bấm **Chuyển sang Word**, rồi **Tải .docx**.

**Lưu ý:** chỉ giữ tiêu đề, đoạn văn, chữ đậm/nghiêng và ngắt trang; ảnh, bảng, màu và font gốc bị bỏ. PDF chia nhiều cột có thể ra sai thứ tự đọc. PDF scan không có lớp chữ nên không chuyển được; hãy chạy **OCR PDF — nhận dạng chữ** trước. Cần lấy bảng thì dùng **PDF sang Excel**.

## Chỉnh sửa PDF

`/pdf/edit` · 🔒 Chạy trên máy bạn

Thêm chữ, ảnh, khung, dấu tích, ô che trắng lên trang và điền form có sẵn trong PDF.

**Cách dùng**
1. Chọn một file PDF.
2. Chọn **Chữ**, **Ảnh**, **Che trắng**, **Khung** hoặc **Dấu tích**, rồi bấm vào chỗ muốn đặt trên trang.
3. Kéo để di chuyển, kéo nút tròn ở góc để đổi cỡ; chỉnh nội dung và màu ở **Đối tượng đang chọn**.
4. Bấm **Lưu PDF**, rồi **Tải về**.

**Tuỳ chọn:** file có ô form sẽ hiện thêm phần **Điền form**. Phím mũi tên dịch từng chút, Delete để xoá.

**Lưu ý:** không sửa được chữ có sẵn. **Che trắng** chỉ phủ lên, chữ bên dưới vẫn còn trong file; thông tin nhạy cảm hãy dùng **Che thông tin PDF**. Chữ có dấu tiếng Việt thêm vào được ghi dưới dạng ảnh.

## Ký tên vào PDF

`/pdf/sign` · 🔒 Chạy trên máy bạn

Tạo chữ ký rồi đặt lên trang bất kỳ, kèm ngày ký nếu cần.

**Cách dùng**
1. Chọn một file PDF.
2. Tạo chữ ký bằng **Vẽ**, **Gõ tên** hoặc **Tải ảnh lên**, rồi bấm **Dùng chữ ký này**.
3. Bấm vào chỗ muốn ký trên trang; kéo để di chuyển hoặc đổi cỡ.
4. Bấm **Lưu PDF đã ký**, rồi **Tải về**.

**Tuỳ chọn:** **Ghi ngày ký** đặt ngày hôm nay dưới chữ ký, **Thêm ngày ở chỗ khác** đặt ngày riêng. Ảnh chữ ký có **Xoá nền trắng** và thanh **Mức xoá nền**.

**Lưu ý:** đây là chữ ký hình ảnh, không phải chữ ký số có chứng thư. Kiểu chữ khi gõ tên phụ thuộc font viết tay có trên máy bạn.

## Đánh số trang PDF

`/pdf/page-numbers` · 🔒 Chạy trên máy bạn

Thêm số trang vào PDF, có xem trước trang đầu tiên được đánh số.

**Cách dùng**
1. Chọn một file PDF.
2. Chọn **Vị trí** (sáu vị trí ở đầu và chân trang) và **Kiểu số trang**.
3. Nếu cần, điền **Bắt đầu từ số** và **Trang cần đánh số**.
4. Bấm **Đánh số … trang**, rồi **Tải về**.

**Tuỳ chọn:** chọn **Tự nhập…** để viết mẫu riêng, `{n}` là số trang và `{total}` là tổng. Chỉnh được cỡ chữ 5–72, **Cách mép (pt)**, màu và **Chữ đậm**.

**Lưu ý:** gõ `2-` để bỏ qua trang bìa; khi đó trang 2 mang số ở ô **Bắt đầu từ số** (mặc định 1). `{total}` là số của trang cuối được đánh, không phải tổng số trang của file. Công cụ không xoá số trang có sẵn.

## Đặt mật khẩu PDF

`/pdf/protect` · 🔒 Chạy trên máy bạn

Khoá PDF để ai mở cũng phải nhập mật khẩu; có thể hạn chế thêm in, sao chép, chỉnh sửa.

**Cách dùng**
1. Chọn một file PDF.
2. Nhập **Mật khẩu mở file** và **Nhập lại mật khẩu**.
3. Bấm **Đặt mật khẩu**, rồi **Tải về**.

**Tuỳ chọn:** bật **Hạn chế quyền (in, sao chép, chỉnh sửa)** để bỏ từng quyền và đặt **Mật khẩu chủ sở hữu**. Để trống ô này thì công cụ tự tạo một mật khẩu ngẫu nhiên và không cho bạn xem.

**Lưu ý:** quên mật khẩu thì không khôi phục được. File mã hoá RC4 128 bit. Hạn chế quyền chỉ có tác dụng với phần mềm tôn trọng chuẩn PDF. File đang có mật khẩu mở phải gỡ trước khi đặt mật khẩu mới.

## Gỡ mật khẩu PDF

`/pdf/unlock` · 🔒 Chạy trên máy bạn

Bỏ mật khẩu mở file khi bạn đã biết mật khẩu, hoặc gỡ hạn chế in, sao chép, chỉnh sửa của file vẫn mở được bình thường.

**Cách dùng**
1. Chọn một file PDF; nhãn trên thẻ file cho biết file có mật khẩu mở, có hạn chế quyền hay không có bảo vệ.
2. Nếu được hỏi, nhập **Mật khẩu của file**.
3. Bấm **Gỡ mật khẩu**, rồi **Tải về**.

**Lưu ý:** công cụ không bẻ khoá: quên mật khẩu mở file thì không dùng được. File chỉ bị hạn chế quyền thì không cần nhập gì. Hầu hết công cụ PDF khác ở đây không nhận file có mật khẩu, nên hãy gỡ ở đây trước. Chỉ dùng với tài liệu bạn được phép mở.

## PDF sang Excel

`/pdf/to-excel` · 🔒 Chạy trên máy bạn

Lấy bảng và số liệu trong PDF ra file .xlsx hoặc CSV, tự chia cột và đổi chữ số thành số tính toán được.

**Cách dùng**
1. Chọn một file PDF; nếu file có mật khẩu, nhập rồi bấm **Mở file**.
2. Kiểm tra bảng xem trước; ô nhận là số có màu xanh, căn phải.
3. Bấm **Tải file Excel (.xlsx)** hoặc **Tải CSV**.

**Tuỳ chọn:** **Mỗi trang một sheet** hoặc **Gộp vào một sheet**. **Đổi chữ số thành số** đi kèm **Dấu thập phân**: **Tự nhận**, dấu phẩy hoặc dấu chấm.

**Lưu ý:** khi tự nhận, `1.000` và `12,500` được hiểu là hàng nghìn; nếu sai, hãy chọn hẳn dấu thập phân. CSV luôn gộp mọi trang. Ô gộp hoặc ô nhiều dòng có thể phải chỉnh lại. Trang scan không có chữ bị bỏ qua.

## Sắp xếp trang PDF

`/pdf/organize` · 🔒 Chạy trên máy bạn

Đổi thứ tự, xoay, xoá, nhân đôi trang, chèn trang trắng hoặc trộn trang từ nhiều PDF rồi lưu thành một file.

**Cách dùng**
1. Thả một hoặc nhiều file PDF.
2. Kéo thả thẻ trang để đổi chỗ; dùng các nút dưới thẻ để xoay, xoá hoặc mở **Thêm thao tác**.
3. Bấm **Lưu PDF**, rồi **Tải về**.

**Tuỳ chọn:** **Thêm trang từ PDF khác**, **Thêm trang trắng**, **Đảo ngược thứ tự**. Khi chọn một trang có thể dùng phím: Alt + ←/→ để di chuyển, R để xoay, D để nhân đôi, Delete để xoá.

**Lưu ý:** không có nút hoàn tác; **Bắt đầu lại** bỏ hết các file đã thêm. Trang trắng lấy cỡ của trang bên cạnh. Khi có nhiều file, nhãn như A1, B3 cho biết trang thuộc file nào.

## OCR PDF — nhận dạng chữ

`/pdf/ocr` · 🌐 Có kết nối ra ngoài: tải bộ nhận dạng Tesseract và dữ liệu ngôn ngữ từ CDN jsDelivr; PDF vẫn xử lý trên máy, không gửi đi

Thêm lớp chữ ẩn vào PDF scan để tìm kiếm và chép chữ được, hình trang gốc giữ nguyên.

**Cách dùng**
1. Chọn một file PDF.
2. Chọn **Ngôn ngữ trong tài liệu** (mặc định Tiếng Việt và Tiếng Anh).
3. Bấm **Nhận dạng và tạo PDF**.
4. Tải PDF, hoặc bấm **Tải .txt** để lấy văn bản.

**Tuỳ chọn:** 9 ngôn ngữ. Độ phân giải 150, 200 hoặc 300 DPI (mặc định, chính xác nhất). **Bỏ qua trang đã có chữ** bật sẵn.

**Lưu ý:** tải vài MB mỗi ngôn ngữ. Mỗi trang có thể mất vài chục giây; bấm **Dừng** vẫn nhận được PDF có các trang đã làm xong. Ảnh mờ, nghiêng dễ ra chữ sai.

## Cắt lề PDF

`/pdf/crop` · 🔒 Chạy trên máy bạn

Thu nhỏ khung trang để bớt lề, tiện đọc trên màn hình nhỏ. Chữ và hình vẫn là vector.

**Cách dùng**
1. Chọn một file PDF.
2. Ở **Tự chọn vùng**, kéo khung trên trang hoặc nhập bốn lề theo mm. Ở **Tự cắt lề trắng**, bấm **Tìm lề trắng**.
3. Chọn phạm vi ở **Áp dụng cho**.
4. Bấm **Cắt … trang**, rồi **Tải về**.

**Tuỳ chọn:** **Chừa lề** 0–50 mm (mặc định 5) khi tự cắt; sau khi tìm vẫn chỉnh được khung từng trang.

**Lưu ý:** khung tự chọn áp cùng tỉ lệ cho mọi trang được chọn. Phần ngoài khung chỉ bị ẩn, dữ liệu vẫn còn trong file; đừng dùng để giấu thông tin nhạy cảm. Trang trắng được giữ nguyên khi tự cắt.

## PDF sang trắng đen

`/pdf/grayscale` · 🔒 Chạy trên máy bạn

Chuyển chữ, hình vẽ và ảnh trong PDF sang thang xám để in đỡ tốn mực màu. Chữ vẫn chọn và tìm được.

**Cách dùng**
1. Chọn một file PDF.
2. Bấm **Chuyển sang trắng đen**.
3. So hai ảnh **Trang 1 — bản gốc** và **Trang 1 — trắng đen**, rồi bấm **Tải về**.

**Lưu ý:** kết quả là thang xám, có nhiều sắc độ xám, không phải chỉ hai màu đen và trắng. Ảnh giữ độ phân giải gốc nên file không chắc nhẹ hơn; cần giảm dung lượng thì dùng **Nén PDF** và bật tuỳ chọn đen trắng. Lần đầu trang tải bộ xử lý Ghostscript khoảng 15 MB. PDF có mật khẩu phải gỡ mật khẩu trước.

## Che thông tin PDF

`/pdf/redact` · 🔒 Chạy trên máy bạn

Bôi đen số giấy tờ, số tài khoản, địa chỉ… và xoá thật nội dung bên dưới trước khi gửi file.

**Cách dùng**
1. Chọn một file PDF.
2. Gõ chữ cần che rồi bấm **Tìm và che**, hoặc bật **Vẽ khung che** và kéo trên trang.
3. Xem lại từng trang có vùng che.
4. Bấm **Che … vùng và lưu PDF**, rồi **Tải về**.

**Tuỳ chọn:** **Phân biệt hoa thường**, **Không phân biệt dấu**; **Độ nét trang bị che** 150, 200 (mặc định) hoặc 300 DPI; xoá luôn thông tin tài liệu (bật sẵn).

**Lưu ý:** trang có vùng che thành ảnh, không còn chọn hay tìm chữ được. Bookmark và file đính kèm không bị thay đổi. Tìm chữ có thể sót khi một cụm bị ngắt thành nhiều đoạn; bản scan phải vẽ khung bằng tay.

## Sửa thông tin PDF

`/pdf/metadata` · 🔒 Chạy trên máy bạn

Xem, sửa hoặc xoá thông tin đi kèm file: tiêu đề, tác giả, chủ đề, từ khoá, phần mềm tạo, ngày tạo và ngày sửa.

**Cách dùng**
1. Chọn một file PDF để xem số trang, phiên bản, khổ giấy và các thông tin hiện có.
2. Sửa các ô cần đổi; ô để trống sẽ bị bỏ khỏi file.
3. Bấm **Lưu thông tin**, hoặc **Xoá toàn bộ thông tin** để xoá sạch, rồi **Tải về**.

**Tuỳ chọn:** **Thêm mục** ở phần **Mục tự đặt** để ghi thông tin riêng; tên mục chỉ gồm chữ không dấu, số, `_` và `-`. **Hoàn tác thay đổi** trả các ô về giá trị ban đầu.

**Lưu ý:** khối thông tin XMP, nếu có, bị bỏ khi lưu. Muốn xoá thông tin nằm trên trang thì dùng **Che thông tin PDF**.

## So sánh PDF

`/pdf/compare` · 🔒 Chạy trên máy bạn

Tìm chỗ khác nhau giữa hai phiên bản PDF, theo chữ hoặc theo hình ảnh trang.

**Cách dùng**
1. Chọn file cho **A — bản cũ** và **B — bản mới**.
2. Mở thẻ **So sánh chữ** để xem dòng thêm, dòng bỏ và từ bị sửa trên từng trang.
3. Mở thẻ **So sánh hình ảnh**, chọn trang của A và B để thấy thay đổi về bố cục, hình vẽ.

**Tuỳ chọn:** **Bỏ qua khoảng trắng** (bật sẵn), **Bỏ qua hoa thường**, **Chỉ hiện trang khác nhau**. Phần hình ảnh có ba kiểu xem: **Tô chỗ khác**, **Cạnh nhau**, **Chồng lớp**.

**Lưu ý:** chữ được so theo đúng số trang; chèn thêm một trang ở giữa có thể làm các trang sau đều báo khác. Bản scan thì so bằng hình ảnh. Kết quả không xuất ra file.

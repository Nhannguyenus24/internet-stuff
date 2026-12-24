# Chuyển đổi file

Các công cụ đổi qua lại giữa định dạng tài liệu, bảng tính và dữ liệu. Nội dung được xử lý trong trình duyệt; chỉ công cụ RSS có thể gọi tới địa chỉ do bạn nhập.

## DOCX ↔ PDF

`/convert/docx-pdf` · 🔒 Chạy trên máy bạn

Chuyển file Word .docx sang PDF, hoặc lấy chữ trong PDF về lại file Word.

**Cách dùng**
1. Chọn chiều **DOCX → PDF** hoặc **PDF → DOCX**, rồi thả file vào khung.
2. Với DOCX → PDF: xem trước, bấm **Lưu thành PDF** và chọn **“Lưu dưới dạng PDF”** trong hộp thoại in.
3. Với PDF → DOCX: bấm **Chuyển sang Word**, rồi **Tải .docx**.

**Tuỳ chọn:** chiều sang PDF có **Khổ giấy** (A4, A5, Letter), **Lề** và **Cỡ chữ**. Chiều sang Word có **Giữ ngắt trang như trong PDF**.

**Lưu ý:** PDF không giống hệt bản in từ Word: mất font gốc, màu, cột, đầu trang/chân trang và số trang. Không nhận .doc đời cũ. Chiều sang Word chỉ lấy chữ, bỏ ảnh và bảng, và không đọc được PDF scan.

## EPUB ↔ PDF

`/convert/epub-pdf` · 🔒 Chạy trên máy bạn

Chuyển sách EPUB sang PDF để in hoặc đọc, hoặc đổi PDF chữ thành EPUB cho máy đọc sách.

**Cách dùng**
1. Chọn **EPUB → PDF** hoặc **PDF → EPUB**, rồi thả một file vào khung.
2. Với EPUB → PDF: bấm **Lưu thành PDF** và chọn **“Lưu dưới dạng PDF”** trong hộp thoại in.
3. Với PDF → EPUB: sửa **Tên sách**, **Tác giả**, chọn cách **Chia chương**, rồi bấm **Tạo EPUB**.

**Tuỳ chọn:** chia chương **Theo tiêu đề lớn** hoặc **Theo số trang** (mặc định 10 trang mỗi chương). Chiều sang PDF chọn được khổ giấy, lề, cỡ chữ.

**Lưu ý:** không đọc được sách có khoá bản quyền (DRM). PDF tạo ra không có mục lục bấm được. PDF → EPUB chỉ lấy chữ, bỏ ảnh và bảng; không nhận PDF scan.

## Chuyển đổi dữ liệu

`/convert/data` · 🔒 Chạy trên máy bạn

Đổi qua lại giữa JSON, XML, YAML, CSV, TSV; xuất thêm bảng HTML hoặc chuỗi đã thoát ký tự để dán vào mã nguồn.

**Cách dùng**
1. Chọn định dạng ở hai ô **Từ** và **Sang**.
2. Dán dữ liệu vào ô bên trái, hoặc bấm **Mở file**; kết quả hiện ngay bên phải.
3. Bấm **Tải về** để lưu. Nút mũi tên giữa hai ô đảo chiều và lấy kết quả làm đầu vào.

**Tuỳ chọn:** tuỳ cặp định dạng, có **Thụt lề**, dấu phân cách CSV, **Dòng đầu là tiêu đề cột**, trải dữ liệu lồng nhau thành cột `a.b.c`, **Tự nhận số và true/false**.

**Lưu ý:** file mở tối đa 20 MB. Bảng HTML chỉ là đích, không đọc ngược được. Chuỗi chỉ đổi được sang JSON hoặc XML. Thuộc tính XML nằm ở khoá có tiền tố `@_`.

## CSV ↔ JSON

`/convert/csv-json` · 🔒 Chạy trên máy bạn

Đổi bảng CSV thành mảng JSON và ngược lại. Đây là trang **Chuyển đổi dữ liệu** chọn sẵn CSV → JSON.

**Cách dùng**
1. Dán CSV vào ô bên trái hoặc bấm **Mở file**.
2. Xem JSON ở ô bên phải, rồi bấm **Tải về**.
3. Muốn làm chiều ngược lại, bấm nút mũi tên giữa hai ô **Từ** và **Sang**.

**Tuỳ chọn:** **Dấu phân cách của CSV nguồn** tự nhận diện hoặc chọn tay. **Cột a.b.c thành đối tượng lồng nhau** và **Tự nhận số và true/false** bật sẵn. Khi xuất CSV có thể chọn dấu chấm phẩy cho Excel tiếng Việt.

**Lưu ý:** số có 0 ở đầu như `0123` và số dài hơn 15 chữ số được giữ dạng chữ. Cột trùng tên được thêm `_2`, `_3`. File mở tối đa 20 MB.

## JSON ↔ YAML

`/convert/json-yaml` · 🔒 Chạy trên máy bạn

Chuyển qua lại giữa JSON và YAML, hay dùng cho file cấu hình. Đây là trang **Chuyển đổi dữ liệu** chọn sẵn JSON → YAML.

**Cách dùng**
1. Dán JSON vào ô bên trái hoặc bấm **Mở file**.
2. Xem YAML ở ô bên phải, rồi bấm **Tải về**.
3. Bấm nút mũi tên giữa hai ô **Từ** và **Sang** để đổi YAML → JSON.

**Tuỳ chọn:** **Thụt lề** 2 hoặc 4 dấu cách; Tab chỉ dùng được khi xuất JSON.

**Lưu ý:** dữ liệu sai cú pháp sẽ báo lỗi, thường kèm dòng và cột. Chú thích trong YAML mất khi đổi sang JSON. YAML có nhiều tài liệu ngăn bởi `---` thành một mảng JSON. File mở tối đa 20 MB.

## XML ↔ JSON

`/convert/xml-json` · 🔒 Chạy trên máy bạn

Chuyển XML thành JSON và ngược lại, giữ thuộc tính của thẻ. Đây là trang **Chuyển đổi dữ liệu** chọn sẵn XML → JSON.

**Cách dùng**
1. Dán XML vào ô bên trái hoặc bấm **Mở file**.
2. Xem JSON ở ô bên phải, rồi bấm **Tải về**.
3. Bấm nút mũi tên giữa hai ô **Từ** và **Sang** để đổi JSON → XML.

**Tuỳ chọn:** **Giữ thuộc tính của thẻ XML** và **Tự nhận số và true/false** bật sẵn. Khi xuất XML, đặt được **Tên thẻ gốc XML** (mặc định `root`) và **Tên thẻ cho phần tử mảng** (mặc định `item`).

**Lưu ý:** thuộc tính nằm ở khoá `@_tên`, chữ trong thẻ có thuộc tính nằm ở `#text`. Ký tự không hợp lệ trong tên thẻ bị thay bằng gạch dưới. Thẻ chỉ xuất hiện một lần thành giá trị đơn, không thành mảng.

## CSV ↔ XLSX

`/convert/csv-xlsx` · 🔒 Chạy trên máy bạn

Đổi CSV thành file Excel, hoặc xuất một trang tính Excel ra CSV đọc đúng tiếng Việt.

**Cách dùng**
1. Chọn **CSV → XLSX** hoặc **XLSX → CSV**.
2. Thả file vào khung; với CSV có thể dán thẳng vào ô **Nội dung CSV**.
3. Kiểm tra bảng xem trước, rồi bấm **Tải file XLSX** hoặc **Tải file CSV**.

**Tuỳ chọn:** CSV → XLSX có **Dấu phân cách**, **Dòng đầu là tiêu đề (in đậm, cố định)** và **Tự nhận ô số**. XLSX → CSV có chọn **Trang tính**, dấu phân cách và **Thêm BOM UTF-8** (bật sẵn).

**Lưu ý:** không đọc được .xls đời cũ hay file có mật khẩu. Mỗi lần xuất một trang tính; công thức lấy kết quả đã tính. Chỉ nhận số dạng `1234.5`; `1.234,5` và `0123` giữ dạng chữ.

## Excel sang bảng HTML

`/convert/excel-html` · 🔒 Chạy trên máy bạn

Xuất một trang tính .xlsx thành mã `<table>` gọn, để dán vào trang web hoặc email.

**Cách dùng**
1. Thả file Excel (.xlsx) vào khung.
2. Nếu file có nhiều trang tính, chọn ở ô **Trang tính**.
3. Xem phần **Xem trước**, rồi chép ở ô **Mã HTML** hoặc bấm **Tải về**.

**Tuỳ chọn:** **Dòng đầu là tiêu đề** (`<th>`) bật sẵn. **Xuất cả trang HTML kèm CSS kẻ bảng** tạo một trang hoàn chỉnh thay vì chỉ mã bảng.

**Lưu ý:** chỉ lấy giá trị ô, công thức lấy kết quả đã tính. Màu sắc, ô gộp, độ rộng cột và hình ảnh không được giữ. Không nhận .xls đời cũ hay file có mật khẩu. Xem trước tối đa 200 dòng; mã quá dài không hiện trong ô mà chỉ chép hoặc tải về.

## RSS / Atom sang JSON

`/convert/rss-json` · 🌐 Có kết nối ra ngoài: chỉ khi bấm “Tải feed”, trình duyệt gọi thẳng tới địa chỉ feed bạn nhập; dán XML hoặc mở file thì xử lý trên máy

Đọc feed RSS 2.0, RSS 1.0 hoặc Atom và xuất JSON gồm thông tin kênh và danh sách bài.

**Cách dùng**
1. Nhập **Địa chỉ feed** rồi bấm **Tải feed**, hoặc dán nội dung vào ô **XML của feed**, hoặc bấm **Mở file**.
2. Chọn kiểu **Kết quả**.
3. Chép JSON ở ô bên phải hoặc bấm **Tải về**.

**Tuỳ chọn:** **Đã chuẩn hoá** dùng chung một bộ khoá cho mọi loại feed và đổi ngày về ISO 8601. **Nguyên bản (mọi thẻ)** giữ mọi thẻ và thuộc tính của XML gốc.

**Lưu ý:** nhiều trang chặn trang web khác đọc feed (CORS); khi đó hãy mở feed ở thẻ mới, chép nội dung rồi dán vào. Giới hạn 10 MB, chờ tối đa 15 giây.

## TXT ↔ Markdown

`/convert/txt-markdown` · 🔒 Chạy trên máy bạn

Đổi Markdown thành văn bản thuần hoặc HTML, và biến văn bản thuần thành Markdown hiển thị y như cũ.

**Cách dùng**
1. Chọn **Markdown → TXT**, **Markdown → HTML** hoặc **TXT → Markdown**.
2. Dán nội dung vào ô bên trái hoặc bấm biểu tượng **Mở file**.
3. Chép kết quả ở ô bên phải, hoặc bấm biểu tượng **Tải về**. Với HTML, xem trước ở dưới và bấm **Tải trang HTML**.

**Tuỳ chọn:** **Đảo chiều — dùng kết quả làm đầu vào** có ở hai chiều Markdown → TXT và TXT → Markdown.

**Lưu ý:** Markdown → TXT bỏ ký hiệu định dạng và ghi địa chỉ liên kết bên cạnh chữ. TXT → Markdown chỉ thoát ký tự đặc biệt và giữ chỗ xuống dòng; công cụ không tự đoán tiêu đề hay danh sách.

## HTML sang Markdown

`/convert/html-markdown` · 🔒 Chạy trên máy bạn

Đổi mã HTML, hoặc nội dung chép từ trang web, Word, Google Docs, thành Markdown.

**Cách dùng**
1. Dán mã HTML hoặc nội dung đã chép vào ô **HTML**, hoặc bấm **Mở file**.
2. Chỉnh kiểu Markdown nếu cần; kết quả cập nhật ngay ở ô **Markdown**.
3. Xem phần **Xem trước Markdown**, rồi chép hoặc bấm **Tải về**.

**Tuỳ chọn:** **Chuẩn GitHub** giữ bảng, gạch ngang, danh sách việc. **Dán giữ định dạng** lấy phần HTML trong bộ nhớ tạm; tắt đi thì dán chữ thuần. Chọn được kiểu tiêu đề, ký hiệu danh sách, khối mã, in đậm, in nghiêng và liên kết.

**Lưu ý:** bảng có ô gộp hoặc bảng lồng nhau được giữ nguyên dạng HTML. File mở tối đa 5 MB. Script, style và iframe bị bỏ.

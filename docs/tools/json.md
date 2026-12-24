# JSON

Các công cụ để định dạng, kiểm tra, sửa, truy vấn, so sánh và chuyển đổi JSON, kèm trình xem CSV. Dữ liệu được xử lý trong trình duyệt; riêng JSON Formatter có thêm chức năng tải từ URL và chia sẻ bằng liên kết.

## JSON Formatter

`/json/format` · 🌐 Có kết nối ra ngoài: chỉ khi bạn bấm **Tải từ URL** hoặc rê chuột vào một đường dẫn ảnh trong cây, trình duyệt gọi thẳng tới địa chỉ đó (không gửi cookie); JSON bạn nhập không được gửi kèm

Trình soạn JSON hai khung: làm đẹp, thu gọn, sửa lỗi, xem dạng cây hoặc sơ đồ, đổi sang XML, CSV, TSV, YAML.

**Cách dùng**
1. Dán JSON vào ô **JSON đầu vào**, hoặc dùng **Mở file**, **Tải từ URL**.
2. Bấm **Định dạng**, **Thu gọn**, **Kiểm tra** hoặc chọn định dạng trong **Chuyển sang…**. JSON hỏng thì bấm **Sửa JSON** rồi xem lại những chỗ đã sửa.
3. Chọn cách xem **Văn bản**, **Cây** hoặc **Sơ đồ**, rồi **Chép**, **Tải về**, **In** hoặc **Chia sẻ**.

**Tuỳ chọn:** thụt lề 2, 3, 4 dấu cách hoặc Tab; **Sắp xếp khoá A→Z** (chỉ có tác dụng với **Định dạng**); **Tự cập nhật**; **Nhớ nội dung cho lần sau** (bật sẵn, lưu trong trình duyệt nếu không quá 500.000 ký tự).

**Lưu ý:** liên kết **Chia sẻ** chứa toàn bộ JSON (đã nén, không mã hoá) ngay trong địa chỉ, sau dấu `#` nên không gửi tới máy chủ khi mở; ai có liên kết là đọc được, nên đừng dùng cho dữ liệu nhạy cảm. Tải từ URL tối đa 20 MB và máy chủ đó phải cho phép CORS.

## JSON Validator

`/json/validate` · 🔒 Chạy trên máy bạn

Kiểm tra JSON có đúng chuẩn không và chỉ ra dòng, cột bị lỗi. Dùng khi một file cấu hình hoặc phản hồi API không đọc được.

**Cách dùng**
1. Dán JSON vào ô **JSON đầu vào** hoặc bấm **Mở file**; kết quả hiện ngay.
2. Nếu có lỗi, đọc lý do và đoạn trích quanh chỗ lỗi, rồi bấm **Tới chỗ lỗi** để đưa con trỏ tới đó.
3. Nếu hợp lệ, xem kiểu gốc, số khoá, số phần tử mảng, độ sâu và dung lượng.

**Lưu ý:** kiểm tra theo JSON chuẩn nên chú thích, nháy đơn và dấu phẩy cuối đều bị báo lỗi (cần các thứ đó thì dùng JSON5 Formatter & Validator). Khoá lặp trong cùng một đối tượng chỉ bị cảnh báo, vì vẫn hợp lệ nhưng chỉ giá trị cuối được dùng.

## JSON Minifier

`/json/minify` · 🔒 Chạy trên máy bạn

Bỏ khoảng trắng và xuống dòng thừa để JSON gọn lại, ví dụ trước khi gửi qua API hoặc nhúng vào mã.

**Cách dùng**
1. Dán JSON vào ô **JSON đầu vào** hoặc bấm **Mở file**.
2. Lấy kết quả ở ô **JSON đã thu gọn** bằng nút chép, hoặc bấm **Tải về** để lưu thành `data.min.json`.
3. Xem dung lượng trước, sau và phần trăm giảm ở dòng bên dưới.

**Lưu ý:** JSON phải hợp lệ thì mới có kết quả; nếu sai, trang báo dòng, cột và có nút **Tới chỗ lỗi**. Số và chuỗi được giữ nguyên từng ký tự, kể cả số rất lớn; thứ tự khoá không đổi.

## JSON Sorter

`/json/sort` · 🔒 Chạy trên máy bạn

Sắp các khoá của JSON theo bảng chữ cái, tuỳ chọn sắp cả mảng. Hữu ích khi muốn hai file có cùng thứ tự để dễ đối chiếu.

**Cách dùng**
1. Dán JSON vào ô **JSON đầu vào** hoặc bấm **Mở file**.
2. Chọn **A → Z** hoặc **Z → A**.
3. Chép kết quả ở ô **JSON đã sắp xếp** hoặc bấm **Tải về** (`sorted.json`).

**Tuỳ chọn:** **Sắp cả các đối tượng lồng bên trong** (bật sẵn); **Sắp mảng số / chuỗi**; **Sắp mảng đối tượng theo khoá**: nhập tên khoá, ví dụ `id`.

**Lưu ý:** kết quả luôn thụt lề 2 dấu cách. Số vượt quá độ chính xác của JavaScript (khoảng 16 chữ số) sẽ bị làm tròn. Khi tắt sắp lồng bên trong, chỉ cấp ngoài cùng được sắp.

## JSON Filter / Query

`/json/query` · 🔒 Chạy trên máy bạn

Lọc và trích dữ liệu từ JSON bằng biểu thức JSONPath, ví dụ lấy mọi tên sản phẩm hoặc các phần tử thoả điều kiện.

**Cách dùng**
1. Dán JSON vào ô **JSON đầu vào** hoặc bấm **Mở file**.
2. Gõ biểu thức vào ô **Biểu thức JSONPath**, ví dụ `$.store.book[?(@.price < 100000)]`. Có thể bấm một ví dụ có sẵn; nếu ô JSON đang trống, dữ liệu mẫu được điền luôn.
3. Xem số mục khớp ở ô **Kết quả**, rồi chép hoặc bấm **Tải về**.

**Tuỳ chọn:** chọn **Giá trị** để lấy dữ liệu, hoặc **Đường dẫn** để lấy vị trí của từng mục khớp.

**Lưu ý:** kết quả luôn là một mảng, kể cả khi chỉ khớp một mục. Các ví dụ được viết cho dữ liệu mẫu. Số quá lớn có thể bị làm tròn.

## JSON Counter

`/json/counter` · 🔒 Chạy trên máy bạn

Thống kê một tài liệu JSON: có bao nhiêu khoá, đối tượng, mảng, giá trị theo từng kiểu và lồng sâu mấy cấp. Dùng để nắm nhanh cấu trúc của file lạ.

**Cách dùng**
1. Dán JSON vào ô **JSON đầu vào** hoặc bấm **Mở file**.
2. Đọc các ô số liệu: **Tổng số khoá**, **Độ sâu lồng nhau**, **Dung lượng** (kèm cỡ khi thu gọn và số dòng), **Giá trị rỗng**…
3. Xem **Mảng dài nhất** và **Chuỗi dài nhất (ký tự)** kèm đường dẫn, rồi bảng **Khoá xuất hiện nhiều nhất** (tối đa 15 khoá).

**Lưu ý:** **Giá trị rỗng** gồm `null`, `""`, `[]` và `{}`. Khoá lặp trong cùng một đối tượng chỉ được đếm một lần.

## JSON Stringify / Escape

`/json/stringify` · 🔒 Chạy trên máy bạn

Biến JSON hoặc văn bản thành chuỗi đã thoát ký tự để nhúng vào JSON khác hay mã nguồn, hoặc làm ngược lại.

**Cách dùng**
1. Chọn **Thành chuỗi (escape)**, **Gỡ chuỗi (unescape)** hoặc **Về một dòng**.
2. Dán nội dung vào ô bên trái hoặc bấm **Mở file**; kết quả hiện ở ô bên phải.
3. Chép hoặc bấm **Tải về**. Nút **Đảo chiều** đưa kết quả trở lại ô nhập và đổi chế độ.

**Tuỳ chọn:** **Nếu là JSON hợp lệ thì gộp một dòng trước khi thoát ký tự** (bật sẵn, chỉ ở chế độ thành chuỗi). Tắt đi để giữ nguyên xuống dòng và thụt lề gốc.

**Lưu ý:** **Về một dòng** cần JSON hợp lệ, còn **Thành chuỗi** nhận mọi văn bản. Khi gỡ chuỗi, có hay không có cặp nháy kép bao ngoài đều được.

## JSON5 Formatter & Validator

`/json/json5` · 🔒 Chạy trên máy bạn

Kiểm tra, làm đẹp JSON5 và đổi sang JSON chuẩn. JSON5 cho phép chú thích, khoá không cần nháy, nháy đơn, dấu phẩy cuối và số hệ 16.

**Cách dùng**
1. Dán nội dung vào ô **JSON5 đầu vào** hoặc bấm **Mở file**.
2. Ở mục **Xuất ra**, chọn **JSON5**, **JSON chuẩn** hoặc **JSON thu gọn**.
3. Chép kết quả hoặc bấm **Tải về**. Nếu sai cú pháp, trang báo dòng và cột.

**Tuỳ chọn:** thụt lề 2, 4 dấu cách hoặc Tab (không áp dụng cho bản thu gọn).

**Lưu ý:** chú thích luôn bị mất, kể cả khi xuất lại JSON5. `NaN` và `Infinity` không có trong JSON chuẩn nên thành `null`, và trang có cảnh báo. Số quá lớn có thể bị làm tròn.

## JSON to TypeScript

`/json/to-typescript` · 🔒 Chạy trên máy bạn

Sinh khai báo `interface` hoặc `type` TypeScript từ một mẫu JSON, chẳng hạn từ phản hồi của một API.

**Cách dùng**
1. Dán dữ liệu vào ô **JSON mẫu** hoặc bấm **Mở file**.
2. Đặt **Tên kiểu gốc** (mặc định `Root`) và chọn **interface** hoặc **type**.
3. Chép mã ở ô **TypeScript** hoặc bấm **Tải về** (`types.ts`).

**Tuỳ chọn:** **Thêm export** (bật sẵn) để thêm `export` trước mỗi khai báo.

**Lưu ý:** kiểu được suy ra từ đúng mẫu bạn dán. Trong mảng đối tượng, khoá chỉ có ở một số phần tử được đánh dấu tuỳ chọn (`?`), nên mẫu càng nhiều phần tử kết quả càng sát. Mảng rỗng thành `unknown[]`; giá trị chỉ thấy `null` thì kiểu là `null`.

## JSON Diff

`/json/diff` · 🔒 Chạy trên máy bạn

So sánh hai JSON theo cấu trúc và liệt kê từng chỗ thêm, xoá, đổi kèm đường dẫn. Dùng khi đối chiếu hai phiên bản cấu hình hoặc hai phản hồi API.

**Cách dùng**
1. Dán hoặc **Mở file** vào hai ô **JSON gốc (trước)** và **JSON mới (sau)**.
2. Xem danh sách điểm khác nhau với giá trị trước và sau.
3. Bấm nhãn thêm, xoá hoặc đổi để chỉ xem loại đó; bấm **Hiện tất cả** để bỏ lọc.

**Tuỳ chọn:** **Đổi chỗ** hoán đổi hai ô.

**Lưu ý:** thứ tự khoá không ảnh hưởng, nhưng mảng được so theo vị trí: chèn một phần tử ở đầu sẽ làm các phần tử sau bị báo khác. Danh sách hiện tối đa 500 điểm, giá trị dài hơn 240 ký tự bị rút ngắn khi hiện.

## CSV Viewer

`/json/csv-viewer` · 🔒 Chạy trên máy bạn

Xem file CSV, TSV dưới dạng bảng để sắp xếp và lọc nhanh mà không cần mở phần mềm bảng tính. Công cụ chỉ để xem, không sửa hay xuất dữ liệu.

**Cách dùng**
1. Kéo thả file `.csv`, `.tsv`, `.txt` vào khung, hoặc dán vào ô **Hoặc dán nội dung CSV**.
2. Bấm tiêu đề cột để sắp tăng, giảm, rồi bỏ sắp.
3. Gõ vào ô **Lọc dòng chứa…** để chỉ giữ các dòng có chữ cần tìm.

**Tuỳ chọn:** **Dấu phân cách** (tự nhận, hoặc phẩy, chấm phẩy, Tab, gạch đứng); **Dòng đầu là tiêu đề**; 25, 50, 100 hoặc 250 dòng mỗi trang.

**Lưu ý:** việc lọc không phân biệt hoa thường nhưng có phân biệt dấu. Cột **#** giữ số thứ tự gốc của dòng. File được đọc theo UTF-8. Nếu các dòng lệch số cột, trang sẽ cảnh báo; hãy thử đổi dấu phân cách.

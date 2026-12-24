# Mã nguồn

Các công cụ làm đẹp, rút gọn, kiểm tra và chuyển đổi mã nguồn, cùng vài tiện ích cho chuỗi và biểu thức chính quy. Tất cả đều xử lý trong trình duyệt.

## Code Formatter

`/code/format` · 🔒 Chạy trên máy bạn

Làm đẹp mã bằng Prettier cho 25 lựa chọn ngôn ngữ, từ JavaScript, TypeScript, Vue, HTML, CSS đến YAML, GraphQL, Markdown, PHP, Java.

**Cách dùng**
1. Chọn **Ngôn ngữ**.
2. Dán mã vào ô bên trái, hoặc bấm **Mở file**, **Mẫu**.
3. Chép kết quả ở ô **Đã định dạng** hoặc bấm **Tải về**.

**Tuỳ chọn:** **Thụt lề** 2, 3, 4 dấu cách hoặc Tab; **Độ rộng dòng** (mặc định 80, từ 20 đến 400); **Nháy đơn** và **Chấm phẩy** cho nhóm JavaScript, TypeScript, Vue; **Giữ khoảng trắng có nghĩa** cho HTML và XML.

**Lưu ý:** mã sai cú pháp thì không có kết quả, trang báo dòng và cột lỗi. File mở vào tối đa 5 MB. Đổi ngôn ngữ chỉ đổi cách đọc mã, không chuyển mã sang ngôn ngữ khác.

## XML Formatter

`/code/format/xml` · 🔒 Chạy trên máy bạn

Trang Code Formatter chọn sẵn XML, để thụt lề và xuống dòng cho XML viết dồn một dòng. Danh sách ngôn ngữ còn có mục riêng cho SOAP và WSDL.

**Cách dùng**
1. Dán XML vào ô bên trái, hoặc bấm **Mở file**, **Mẫu**.
2. Chỉnh **Thụt lề** và **Độ rộng dòng** nếu cần.
3. Chép kết quả ở ô **Đã định dạng** hoặc bấm **Tải về**.

**Tuỳ chọn:** **Giữ khoảng trắng có nghĩa** (tắt sẵn). Khi tắt, kết quả gọn dễ đọc nhưng khoảng trắng quanh văn bản có thể thay đổi; bật lên nếu khoảng trắng trong tài liệu quan trọng.

**Lưu ý:** XML sai cú pháp sẽ báo lỗi kèm dòng, cột. Đổi **Ngôn ngữ** ở đây sẽ chuyển sang trang Code Formatter chung và xoá nội dung đang nhập, nên hãy chọn trước khi dán.

## HTML Formatter

`/code/format/html` · 🔒 Chạy trên máy bạn

Trang Code Formatter chọn sẵn HTML. CSS trong thẻ `<style>` và JavaScript trong thẻ `<script>` cũng được làm đẹp theo.

**Cách dùng**
1. Dán HTML vào ô bên trái, hoặc bấm **Mở file**, **Mẫu**.
2. Chọn **Thụt lề** và **Độ rộng dòng** (mặc định 80).
3. Chép kết quả hoặc bấm **Tải về** (`formatted.html`).

**Tuỳ chọn:** **Giữ khoảng trắng có nghĩa** (bật sẵn) giữ đúng cách hiển thị, nên đôi chỗ dấu `>` bị đẩy xuống dòng. Tắt đi để mã gọn hơn, nhưng khoảng trắng quanh chữ nội dòng có thể thêm hoặc bớt.

**Lưu ý:** đổi **Ngôn ngữ** ở đây sẽ chuyển sang trang Code Formatter chung và xoá nội dung đang nhập. Muốn xem thử trang HTML thì dùng Xem XML / YAML / HTML.

## CSS Formatter

`/code/format/css` · 🔒 Chạy trên máy bạn

Trang Code Formatter chọn sẵn CSS, để tách mỗi luật và khai báo ra dòng riêng khi đọc hoặc sửa CSS đã bị nén.

**Cách dùng**
1. Dán CSS vào ô bên trái, hoặc bấm **Mở file**, **Mẫu**.
2. Chọn **Thụt lề** 2, 3, 4 dấu cách hoặc Tab, và **Độ rộng dòng**.
3. Chép kết quả ở ô **Đã định dạng** hoặc bấm **Tải về** (`formatted.css`).

**Lưu ý:** muốn làm đẹp file SCSS hoặc LESS, chọn ở ô **Ngôn ngữ** trước khi dán, vì đổi ngôn ngữ ở trang này sẽ xoá nội dung đang nhập. Lựa chọn đó chỉ định dạng file SCSS/LESS có sẵn; để biên dịch ra CSS, dùng SCSS / Sass / LESS sang CSS.

## JavaScript Formatter

`/code/format/javascript` · 🔒 Chạy trên máy bạn

Trang Code Formatter chọn sẵn JavaScript, xử lý được cả mã JSX. Dùng để đọc mã viết dồn hoặc thống nhất phong cách.

**Cách dùng**
1. Dán mã vào ô bên trái, hoặc bấm **Mở file**, **Mẫu**.
2. Bật tắt **Nháy đơn**, **Chấm phẩy** theo quy ước của dự án.
3. Chép kết quả ở ô **Đã định dạng** hoặc bấm **Tải về** (`formatted.js`).

**Tuỳ chọn:** mặc định dùng nháy kép, có chấm phẩy, thụt lề 2 dấu cách, dòng rộng 80 ký tự.

**Lưu ý:** công cụ không khôi phục tên biến đã bị rút ngắn. Mã TypeScript cần chọn **TypeScript** hoặc **TSX** ở ô **Ngôn ngữ**; đổi ngôn ngữ ở trang này sẽ xoá nội dung đang nhập, nên hãy chọn trước khi dán.

## YAML Formatter

`/code/format/yaml` · 🔒 Chạy trên máy bạn

Trang Code Formatter chọn sẵn YAML, để thống nhất thụt lề và khoảng trắng trong các file cấu hình.

**Cách dùng**
1. Dán YAML vào ô bên trái, hoặc bấm **Mở file**, **Mẫu**.
2. Chọn **Thụt lề** và **Độ rộng dòng** nếu cần.
3. Chép kết quả ở ô **Đã định dạng** hoặc bấm **Tải về** (`formatted.yaml`).

**Lưu ý:** YAML dùng thụt lề để thể hiện cấu trúc, nên file thụt lề sai sẽ bị báo lỗi kèm dòng, cột hoặc được hiểu theo cấu trúc khác; hãy xem lại kết quả. Muốn có danh sách lỗi đầy đủ, kể cả khoá trùng, dùng Kiểm tra cú pháp. Đổi **Ngôn ngữ** ở trang này sẽ xoá nội dung đang nhập.

## Rút gọn mã (Minify)

`/code/minify` · 🔒 Chạy trên máy bạn

Thu nhỏ JavaScript, CSS, HTML, XML, JSON để file nhẹ hơn, kèm dung lượng trước và sau.

**Cách dùng**
1. Chọn **JavaScript**, **CSS**, **HTML**, **XML** hoặc **JSON**.
2. Dán mã vào ô bên trái, hoặc bấm **Mở file**, **Mẫu**.
3. Chép kết quả ở ô **Đã rút gọn** hoặc bấm **Tải về**.

**Tuỳ chọn:** **Đổi tên biến cho ngắn** (JavaScript, bật sẵn); **Bỏ chú thích** (HTML và XML, bật sẵn).

**Lưu ý:** JavaScript và CSS luôn bị bỏ chú thích thường. HTML được rút gọn thận trọng: nội dung `<script>`, `<style>`, `<pre>`, `<textarea>` giữ nguyên từng ký tự. XML và JSON sai cú pháp sẽ bị từ chối. File mở vào tối đa 5 MB; nên giữ lại bản gốc.

## Kiểm tra cú pháp

`/code/validate` · 🔒 Chạy trên máy bạn

Tìm lỗi cú pháp trong XML, YAML, HTML và JSON5, chỉ ra dòng và cột.

**Cách dùng**
1. Chọn **XML**, **YAML**, **HTML** hoặc **JSON5**.
2. Dán nội dung vào ô bên trái, hoặc bấm **Mở file**.
3. Đọc cột **Kết quả**; bấm vào một mục để đưa con trỏ tới đúng chỗ đó.

**Lưu ý:** kết quả chia ba mức: **Lỗi**, **Cảnh báo**, **Gợi ý**. XML chỉ được kiểm tra đúng cú pháp, không đối chiếu DTD hay XSD, và chỉ báo lỗi đầu tiên. YAML kiểm tra theo bản 1.2, gồm cả khoá trùng. HTML chỉ bắt những lỗi chắc chắn như thẻ chưa đóng, `id` trùng, thuộc tính lặp, ảnh thiếu `alt`; đây không phải bài kiểm tra đầy đủ theo chuẩn W3C.

## Xem XML / YAML / HTML

`/code/view` · 🔒 Chạy trên máy bạn

Duyệt XML, YAML dưới dạng cây đóng mở được, hoặc xem trước HTML trong khung cách ly.

**Cách dùng**
1. Chọn **XML**, **YAML** hoặc **HTML**.
2. Dán nội dung vào ô bên trái, hoặc bấm **Mở file**, **Mẫu**.
3. Với XML và YAML, bấm từng nhánh trong cây, hoặc dùng **Mở hết**, **Thu gọn hết**. Với HTML, xem ở khung **Xem trước**.

**Tuỳ chọn:** **Cho tải ảnh và CSS từ mạng** (chỉ với HTML, tắt sẵn). Khi bật, trình duyệt sẽ kết nối tới các địa chỉ ảnh, CSS, phông chữ, media ghi trong mã HTML.

**Lưu ý:** trong khung xem trước, script, biểu mẫu và liên kết không hoạt động, nên trang dựng bằng JavaScript sẽ không hiện đủ. Cây hỗ trợ tối đa 50.000 nút.

## Escape / Unescape

`/code/escape` · 🔒 Chạy trên máy bạn

Thoát ký tự đặc biệt để đặt văn bản vào HTML, XML, JavaScript, Java, C#, JSON, CSV hoặc SQL, và giải thoát ngược lại.

**Cách dùng**
1. Chọn ngôn ngữ đích, rồi chọn **Escape** hoặc **Unescape**.
2. Nhập hoặc dán văn bản vào ô bên trái.
3. Chép kết quả bên phải. **Đảo chiều với kết quả** đưa kết quả vào ô nhập và đổi chiều.

**Tuỳ chọn:** **Thoát cả ký tự có dấu / emoji** để kết quả chỉ còn ASCII (không có với CSV và SQL).

**Lưu ý:** CSV coi toàn bộ văn bản là một ô. SQL chỉ viết đôi dấu nháy đơn; đây không phải cách chống SQL injection, trong ứng dụng thật hãy dùng truy vấn có tham số. Với C#, công cụ dùng kiểu chuỗi thường, không phải `@"…"`.

## cURL Formatter

`/code/curl` · 🔒 Chạy trên máy bạn

Tách một lệnh curl dài thành nhiều dòng dễ đọc và bảng phân tích phương thức, URL, tham số, header, thân request. Lệnh chỉ được đọc như văn bản, không chạy và không gửi request nào.

**Cách dùng**
1. Dán lệnh vào ô **Lệnh curl** hoặc bấm **Mẫu**.
2. Chép bản nhiều dòng ở ô **Lệnh đã định dạng**.
3. Xem các bảng bên cạnh: **Yêu cầu**, **Tham số truy vấn**, **Header**, **Thân request**, **Tuỳ chọn khác**…

**Lưu ý:** lệnh phải bắt đầu bằng `curl`. Phần sau `|`, `>`, `&&`, `;` bị bỏ qua và có cảnh báo. Tuỳ chọn ngắn được viết lại bằng tên dài, ví dụ `-H` thành `--header`. Nếu có nhiều URL, chỉ URL đầu tiên được phân tích. Trang cảnh báo khi lệnh có `-k`, tức bỏ qua kiểm tra chứng chỉ TLS.

## Tiện ích chuỗi

`/code/string` · 🔒 Chạy trên máy bạn

Tập hợp 17 thao tác nhanh trên văn bản: đảo ngược, lặp, dọn khoảng trắng, đệm ký tự, tạo slug, đánh số dòng, đếm và trích dữ liệu.

**Cách dùng**
1. Chọn việc cần làm ở ô **Thao tác**; dòng gợi ý bên dưới giải thích thao tác đó.
2. Điền tham số nếu có, ví dụ **Số lần**, **Độ dài**, **Ngăn cách**, **Chuỗi cần đếm**.
3. Dán nội dung vào ô **Văn bản**, rồi chép kết quả hoặc bấm **Tải về**.

**Tuỳ chọn:** **Phân biệt hoa thường** khi đếm; **Bỏ kết quả trùng** (bật sẵn) khi trích email, URL, số.

**Lưu ý:** tạo slug, đệm ký tự và cắt khoảng trắng áp dụng cho từng dòng. Lặp chuỗi giới hạn khoảng 2 triệu ký tự kết quả. Trích URL chỉ lấy địa chỉ `http` và `https`.

## Regex Tester

`/code/regex` · 🔒 Chạy trên máy bạn

Thử biểu thức chính quy JavaScript trên một đoạn văn bản: tô sáng chỗ khớp, xem nhóm bắt và thử thay thế.

**Cách dùng**
1. Gõ biểu thức vào mục **Biểu thức** và chọn cờ (sẵn cờ `g`).
2. Dán văn bản vào ô **Chuỗi thử**, xem phần tô sáng và **Danh sách chỗ khớp**.
3. Muốn thử thay thế, bật công tắc **Bật** ở mục **Thay thế** và điền ô **Thay bằng**: `$1` cho nhóm, `$<tên>` cho nhóm có tên, `$&` cho cả phần khớp.

**Tuỳ chọn:** bấm một mục trong **Tra cứu nhanh** để chèn vào biểu thức; **Chép /…/** chép biểu thức kèm cờ.

**Lưu ý:** cú pháp theo JavaScript, có thể khác PCRE hay Python. Bỏ cờ `g` thì chỉ tìm chỗ khớp đầu tiên. Biểu thức chạy quá 2,5 giây sẽ bị dừng. Danh sách hiện tối đa 1.000 chỗ khớp, phần tô sáng tối đa 50.000 ký tự.

## Dữ liệu sang lớp (19 ngôn ngữ)

`/codegen/data-to-class` · 🔒 Chạy trên máy bạn

Sinh lớp hoặc kiểu dữ liệu từ JSON hay XML mẫu cho 19 ngôn ngữ đích như Java, C#, Python, Go, Rust, Swift, Kotlin, Dart, C++, TypeScript.

**Cách dùng**
1. Chọn **Ngôn ngữ đích** và đặt **Tên kiểu gốc** (mặc định `Root`).
2. Dán dữ liệu vào ô **JSON hoặc XML đầu vào**, hoặc bấm **Mở file**; định dạng được tự nhận.
3. Chép mã hoặc bấm **Tải về**.

**Tuỳ chọn:** **Chỉ sinh kiểu (bỏ mã đọc/ghi JSON)** (bật sẵn); **Tự nhận enum, ngày giờ, UUID, map** (bật sẵn); mỗi ngôn ngữ có thêm tuỳ chọn riêng.

**Lưu ý:** khi đang bật **Chỉ sinh kiểu**, các tuỳ chọn về thư viện, package, namespace có thể không thấy trong kết quả. Với XML, thẻ chỉ xuất hiện một lần được hiểu là đối tượng đơn, không phải mảng.

## JSON sang Java

`/codegen/json-to-java` · 🔒 Chạy trên máy bạn

Sinh lớp Java từ JSON hoặc XML mẫu, tách sẵn các đối tượng lồng nhau thành lớp riêng.

**Cách dùng**
1. Dán dữ liệu vào ô **JSON hoặc XML đầu vào**, hoặc bấm **Mở file**, **Mẫu JSON**, **Mẫu XML**.
2. Đặt **Tên kiểu gốc**, ví dụ `Order`.
3. Chép mã ở ô **Mã Java** hoặc bấm **Tải về**.

**Tuỳ chọn:** **Package** (mặc định `com.example`); **Kiểu mảng** là List hoặc Array; **Dùng Lombok** (tắt sẵn); **Tự nhận enum, ngày giờ, UUID, map**.

**Lưu ý:** **Chỉ sinh kiểu (bỏ mã đọc/ghi JSON)** đang bật sẵn nên package và phần liên quan tới thư viện JSON có thể không hiện; tắt đi để có mã đầy đủ. Kiểu được đoán từ mẫu, nên hãy dùng mẫu có đủ các trường.

## JSON sang C#

`/codegen/json-to-csharp` · 🔒 Chạy trên máy bạn

Sinh lớp C# từ JSON hoặc XML mẫu, dùng với System.Text.Json hoặc Newtonsoft.Json.

**Cách dùng**
1. Dán dữ liệu vào ô **JSON hoặc XML đầu vào**, hoặc bấm **Mở file**.
2. Đặt **Tên kiểu gốc** và chọn **Thư viện JSON**.
3. Chép mã ở ô **Mã C#** hoặc bấm **Tải về**.

**Tuỳ chọn:** **Namespace** (mặc định `QuickType`); **Thư viện JSON** (mặc định System.Text.Json); **Kiểu mảng** (mặc định Array, có thể chọn List).

**Lưu ý:** **Chỉ sinh kiểu (bỏ mã đọc/ghi JSON)** bật sẵn, nên namespace và phần gắn với thư viện JSON có thể không xuất hiện. Tắt công tắc này nếu bạn cần mã đọc, ghi JSON hoàn chỉnh.

## JSON sang Python

`/codegen/json-to-python` · 🔒 Chạy trên máy bạn

Sinh lớp Python từ JSON hoặc XML mẫu, dạng dataclass hoặc model pydantic.

**Cách dùng**
1. Dán dữ liệu vào ô **JSON hoặc XML đầu vào**, hoặc bấm **Mở file**.
2. Đặt **Tên kiểu gốc** và chọn **Phiên bản Python**.
3. Chép mã ở ô **Mã Python** hoặc bấm **Tải về**.

**Tuỳ chọn:** **Phiên bản Python** từ 3.5 đến 3.10 (mặc định 3.10); **Dùng pydantic BaseModel** (tắt sẵn); **Tự nhận enum, ngày giờ, UUID, map** (bật sẵn).

**Lưu ý:** **Chỉ sinh kiểu (bỏ mã đọc/ghi JSON)** bật sẵn; tắt đi nếu cần cả hàm chuyển đổi từ và sang JSON. Nếu việc tự nhận đoán nhầm một chuỗi thành enum hay ngày giờ, hãy tắt tuỳ chọn tự nhận.

## JSON sang Go

`/codegen/json-to-go` · 🔒 Chạy trên máy bạn

Sinh struct Go kèm tag `json` từ JSON hoặc XML mẫu, tiện khi viết phần đọc phản hồi API.

**Cách dùng**
1. Dán dữ liệu vào ô **JSON hoặc XML đầu vào**, hoặc bấm **Mở file**.
2. Đặt **Tên kiểu gốc** và **Package** (mặc định `main`).
3. Chép mã ở ô **Mã Go** hoặc bấm **Tải về**.

**Tuỳ chọn:** **Thêm omitempty cho mọi trường** (tắt sẵn); **Tự nhận enum, ngày giờ, UUID, map** (bật sẵn).

**Lưu ý:** **Chỉ sinh kiểu (bỏ mã đọc/ghi JSON)** bật sẵn; riêng với Go, dòng `package` vẫn được giữ. Kiểu số và trường tuỳ chọn được đoán từ mẫu, nên dùng mẫu có nhiều phần tử sẽ sát hơn.

## JSON sang Kotlin

`/codegen/json-to-kotlin` · 🔒 Chạy trên máy bạn

Sinh data class Kotlin từ JSON hoặc XML mẫu, dùng với Jackson, Klaxon hoặc kotlinx.serialization.

**Cách dùng**
1. Dán dữ liệu vào ô **JSON hoặc XML đầu vào**, hoặc bấm **Mở file**.
2. Đặt **Tên kiểu gốc** và chọn **Thư viện JSON** (mặc định Jackson).
3. Chép mã ở ô **Mã Kotlin** hoặc bấm **Tải về**.

**Tuỳ chọn:** **Package** (mặc định `com.example`); **Tự nhận enum, ngày giờ, UUID, map** (bật sẵn).

**Lưu ý:** nếu đổi **Thư viện JSON** hay **Package** mà mã không thay đổi, hãy tắt **Chỉ sinh kiểu (bỏ mã đọc/ghi JSON)**. Công tắc này bật sẵn và có thể bỏ các phần liên quan tới thư viện, package.

## JSON sang Swift

`/codegen/json-to-swift` · 🔒 Chạy trên máy bạn

Sinh struct hoặc class Swift từ JSON hoặc XML mẫu, dùng khi viết phần đọc dữ liệu cho ứng dụng Apple.

**Cách dùng**
1. Dán dữ liệu vào ô **JSON hoặc XML đầu vào**, hoặc bấm **Mở file**.
2. Đặt **Tên kiểu gốc**, chọn **Khai báo bằng** struct hoặc class.
3. Chép mã ở ô **Mã Swift** hoặc bấm **Tải về**.

**Tuỳ chọn:** **Mức truy cập** internal (mặc định) hoặc public; **Tự nhận enum, ngày giờ, UUID, map** (bật sẵn).

**Lưu ý:** **Chỉ sinh kiểu (bỏ mã đọc/ghi JSON)** đang bật sẵn. Nếu bạn cần phần mã đọc, ghi JSON đi kèm, hãy tắt công tắc này rồi xem lại kết quả.

## JSON sang JSON Schema

`/codegen/json-schema` · 🔒 Chạy trên máy bạn

Suy ra một JSON Schema từ dữ liệu JSON hoặc XML mẫu, làm điểm khởi đầu để viết quy tắc kiểm tra dữ liệu.

**Cách dùng**
1. Dán dữ liệu vào ô **JSON hoặc XML đầu vào**, hoặc bấm **Mở file**.
2. Đặt **Tên kiểu gốc** (mặc định `Root`).
3. Chép schema ở ô **Mã JSON Schema** hoặc bấm **Tải về** (đuôi `.schema.json`).

**Tuỳ chọn:** **Tự nhận enum, ngày giờ, UUID, map** (bật sẵn). Công tắc **Chỉ sinh kiểu** bị khoá vì không áp dụng cho JSON Schema.

**Lưu ý:** schema chỉ phản ánh mẫu bạn dán: trường nào bắt buộc, kiểu gì đều được đoán từ đó. Hãy xem lại và chỉnh tay trước khi dùng để kiểm tra dữ liệu thật.

## SCSS / Sass / LESS sang CSS

`/codegen/css` · 🔒 Chạy trên máy bạn

Biên dịch SCSS, Sass (cú pháp thụt lề) hoặc LESS thành CSS, báo lỗi kèm dòng và cột.

**Cách dùng**
1. Chọn kiểu ở ô **Chuyển đổi**, ví dụ **SCSS → CSS**.
2. Dán mã vào ô đầu vào, hoặc bấm **Mở file**, **Dán mẫu**.
3. Chép kết quả hoặc bấm **Tải về**.

**Tuỳ chọn:** **Đầy đủ** hoặc **Nén gọn** cho CSS đầu ra.

**Lưu ý:** chỉ biên dịch một file: `@import`, `@use` tới file khác không chạy, còn module có sẵn như `sass:math` vẫn dùng được. **CSS → SCSS** và **CSS → LESS** chỉ kiểm tra rồi giữ nguyên nội dung để bạn lưu với đuôi mới, không tự lồng selector. Chưa hỗ trợ Stylus hay đổi qua lại giữa SCSS, Sass và LESS.

## SQL Formatter

`/code/sql-format` · 🔒 Chạy trên máy bạn

Làm đẹp câu SQL theo đúng phương ngữ hoặc rút gọn về một dòng. Công cụ chỉ xử lý văn bản, không chạy câu lệnh.

**Cách dùng**
1. Chọn **Làm đẹp** hoặc **Rút gọn**.
2. Chọn **Phương ngữ SQL** (20 lựa chọn, gồm MySQL, PostgreSQL, SQL Server, Oracle, SQLite, BigQuery; mặc định SQL chuẩn).
3. Dán câu lệnh vào ô **SQL** hoặc bấm **Mở file**, rồi chép hoặc **Tải về** kết quả.

**Tuỳ chọn:** **Chữ hoa / thường từ khoá** (mặc định viết hoa, áp dụng cả cho kiểu dữ liệu và tên hàm); **Thụt lề**; **Canh cột từ khoá**; **Bỏ dấu cách quanh toán tử**.

**Lưu ý:** nếu báo lỗi, hãy thử đúng phương ngữ của bạn. **Rút gọn** bỏ chú thích nhưng giữ dạng gợi ý `/*! … */` và `/*+ … */`. File mở vào tối đa 5 MB.

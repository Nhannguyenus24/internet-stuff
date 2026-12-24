# Văn bản

Các công cụ đếm, dọn, đổi kiểu và so sánh văn bản, đọc và nhận dạng giọng nói, soạn Markdown. Trừ công cụ nhận dạng giọng nói, văn bản được xử lý ngay trong trình duyệt.

## Đếm từ

`/text/word-counter` · 🔒 Chạy trên máy bạn

Đếm từ, câu, đoạn và ước tính thời gian đọc của một bài viết. Hợp khi cần viết đúng số từ yêu cầu hoặc xem từ nào bị lặp nhiều.

**Cách dùng**
1. Gõ hoặc dán bài vào ô **Văn bản**.
2. Xem số **Từ**, **Ký tự**, **Câu**, **Đoạn**, **Dòng**, **Thời gian đọc** và **Thời gian nói**; số liệu cập nhật khi gõ.
3. Xem mục **Từ hay gặp nhất** (tối đa 10 từ).

**Lưu ý:** Với tiếng Việt, mỗi tiếng cách nhau bởi khoảng trắng tính là một từ, nên “học sinh” là 2 từ. Thời gian tính cố định 200 từ/phút khi đọc và 130 từ/phút khi nói; muốn đổi tốc độ, dùng công cụ Thời gian đọc. Bảng từ hay gặp bỏ qua các từ quá phổ biến (và, là, của, the, of…), số và từ chỉ có một chữ cái.

## Đếm ký tự

`/text/char-counter` · 🔒 Chạy trên máy bạn

Đếm ký tự theo nhiều cách và theo dõi giới hạn độ dài, ví dụ khi viết tin nhắn, mô tả SEO hay bài đăng.

**Cách dùng**
1. Gõ hoặc dán nội dung vào ô **Văn bản**.
2. Ở mục **Giới hạn độ dài**, chọn **160 (SMS / mô tả SEO)**, **280 (X / Twitter)** hoặc **Tự đặt** rồi nhập **Số ký tự tối đa**.
3. Xem thanh tiến độ báo còn hay vượt bao nhiêu ký tự, và bảng số liệu bên dưới.

**Lưu ý:** Giới hạn tính theo số chữ nhìn thấy: một emoji hay một chữ có dấu là 1 ký tự. Hệ thống khác có thể đếm theo **Đơn vị UTF-16** hoặc **Byte UTF-8**, nên hãy xem đúng dòng bạn cần. Công cụ không quy đổi theo cách tính riêng của từng nhà mạng hay mạng xã hội.

## Đổi kiểu chữ

`/text/case` · 🔒 Chạy trên máy bạn

Đổi văn bản sang chữ hoa, chữ thường, viết hoa đầu câu hoặc các kiểu đặt tên trong lập trình. Xử lý đúng chữ tiếng Việt có dấu.

**Cách dùng**
1. Dán nội dung vào ô **Văn bản gốc**, hoặc bấm **Ví dụ** để thử.
2. Chọn kiểu ở mục **Đổi sang**.
3. Chép kết quả ở ô bên dưới.

**Tuỳ chọn:** **CHỮ HOA**, **chữ thường**, **Viết Hoa Mỗi Từ**, **Viết hoa đầu câu**, **đẢO hOA tHƯỜNG**, camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE và **Bỏ dấu tiếng Việt**.

**Lưu ý:** Các kiểu lập trình xử lý từng dòng riêng, bỏ dấu câu nhưng vẫn giữ dấu tiếng Việt; cần tên không dấu thì bỏ dấu trước. **Viết hoa đầu câu** đưa mọi chữ còn lại về chữ thường, kể cả tên riêng.

## Xoá dòng trùng lặp

`/text/dedupe` · 🔒 Chạy trên máy bạn

Lọc danh sách để mỗi dòng chỉ còn một lần, giữ nguyên thứ tự. Dùng cho danh sách email, từ khoá, mã đơn…

**Cách dùng**
1. Dán danh sách vào ô **Danh sách gốc**, mỗi dòng một mục.
2. Chọn cách so sánh ở phía trên.
3. Chép ô **Kết quả** hoặc bấm **Tải về** để lấy file `.txt`; thông báo bên dưới cho biết đã xoá bao nhiêu dòng.

**Tuỳ chọn:** **Không phân biệt hoa/thường**, **Bỏ khoảng trắng đầu/cuối dòng** (bật sẵn), **Xoá dòng trống**, **Giữ dòng đầu tiên** hoặc **Giữ dòng cuối cùng**.

**Lưu ý:** Nếu không bật **Xoá dòng trống**, các dòng trống cũng bị coi là trùng nhau và chỉ còn lại một dòng.

## Sắp xếp dòng

`/text/sort` · 🔒 Chạy trên máy bạn

Sắp xếp danh sách theo bảng chữ cái tiếng Việt, theo số, theo độ dài, đảo ngược hoặc xáo trộn.

**Cách dùng**
1. Dán danh sách vào ô **Danh sách gốc**, mỗi dòng một mục.
2. Chọn kiểu: **A → Z**, **Z → A**, **Số tăng dần**, **Số giảm dần**, **Ngắn → dài**, **Dài → ngắn**, **Đảo ngược thứ tự** hoặc **Xáo trộn**.
3. Chép kết quả hoặc bấm **Tải về**. Khi xáo trộn, bấm **Xáo lại** để có thứ tự khác.

**Tuỳ chọn:** **Không phân biệt hoa/thường** và **Bỏ dòng trống** (bật sẵn), **Bỏ dòng trùng**.

**Lưu ý:** Kiểu sắp theo số chỉ đọc con số ở đầu dòng và hiểu dấu chấm, dấu phẩy là dấu thập phân: “1.500” được tính là 1,5. Hãy bỏ dấu phân cách hàng nghìn trước khi sắp.

## Tìm & thay thế

`/text/find-replace` · 🔒 Chạy trên máy bạn

Thay hàng loạt một cụm từ trong văn bản, bằng chữ thường hoặc biểu thức chính quy (regex), có xem trước chỗ khớp.

**Cách dùng**
1. Dán nội dung vào ô **Văn bản gốc**.
2. Nhập ô **Tìm** và **Thay bằng** (để trống nếu muốn xoá).
3. Kiểm tra phần tô sáng ở **Chỗ khớp trong văn bản gốc**, rồi chép hoặc bấm **Tải về** ở ô **Kết quả sau khi thay**.

**Tuỳ chọn:** **Biểu thức chính quy (regex)**, **Thay tất cả (g)** (bật sẵn), **Không phân biệt hoa/thường (i)**, **Chỉ khớp nguyên từ**. Khi bật regex có thêm hai cờ m và s; ô thay thế dùng được `$1`, `$2`, `$&`.

**Lưu ý:** Biểu thức chạy quá 2,5 giây sẽ bị dừng. Văn bản dài chỉ được tô sáng phần đầu, nhưng việc thay thế vẫn áp dụng cho toàn bộ.

## So sánh văn bản

`/text/diff` · 🔒 Chạy trên máy bạn

Tìm chỗ khác nhau giữa hai bản của cùng một nội dung, tô sáng đến từng từ trong dòng bị sửa.

**Cách dùng**
1. Dán bản cũ vào ô **Văn bản gốc** và bản mới vào ô **Văn bản mới**, hoặc bấm **Dán mẫu** để xem thử.
2. Xem mục **Khác biệt**: màu đỏ là phần bị xoá, màu xanh là phần được thêm.
3. Đổi giữa **Hai cột** và **Một cột** tuỳ cách bạn muốn đọc.

**Tuỳ chọn:** **Đổi chỗ** hai bên, **Bỏ qua khoảng trắng**, **Không phân biệt hoa/thường**, **Chỉ hiện chỗ khác** (giữ 2 dòng xung quanh mỗi thay đổi).

**Lưu ý:** Công cụ so theo dòng trước rồi mới so trong dòng. Khi hai bản khác nhau quá nhiều, phần giữa có thể hiện thành “xoá hết, thêm hết”.

## Đọc văn bản thành giọng nói

`/text/text-to-speech` · 🔒 Chạy trên máy bạn

Cho máy đọc to một đoạn văn bản và tô sáng từ đang đọc. Dùng để nghe bài viết hoặc soát lỗi.

**Cách dùng**
1. Dán nội dung vào ô **Văn bản**.
2. Ở mục **Giọng đọc**, chọn **Ngôn ngữ** và **Giọng**.
3. Bấm **Đọc**; dùng **Tạm dừng**, **Đọc tiếp** hoặc **Dừng** khi cần.

**Tuỳ chọn:** **Tốc độ** 0,5–2×, **Cao độ** 0–2×, **Âm lượng**. Phải dừng đọc mới chỉnh được.

**Lưu ý:** Giọng do trình duyệt và hệ điều hành cung cấp. Giọng có nhãn **trực tuyến** (ví dụ giọng Google trong Chrome) gửi văn bản tới máy chủ của nhà cung cấp giọng; với nội dung riêng tư, hãy chọn giọng không có nhãn này. Máy không có giọng tiếng Việt thì cần cài thêm trong cài đặt hệ điều hành. Không tải được file âm thanh.

## Chuyển giọng nói thành văn bản

`/text/speech-to-text` · 🌐 Có kết nối ra ngoài: Chrome và Edge gửi âm thanh từ micro tới máy chủ nhận dạng của Google/Microsoft; Safari có thể xử lý trên máy hoặc gửi tới Apple

Nói vào micro, chữ hiện ra ngay để sửa, chép hoặc tải về. Bản thân trang không lưu âm thanh.

**Cách dùng**
1. Chọn **Ngôn ngữ bạn nói** (17 lựa chọn).
2. Bấm **Bắt đầu nói** và cho phép dùng micro.
3. Nói rõ, ngắt hơi giữa các câu; bấm **Dừng** khi xong.
4. Sửa trong ô **Văn bản**, rồi bấm **Chép** hoặc **Tải .txt**.

**Tuỳ chọn:** **Viết hoa đầu câu** và **Thêm dấu chấm khi ngắt lời** (bật sẵn), **Mỗi lần ngắt lời xuống dòng**.

**Lưu ý:** Firefox chưa hỗ trợ; hãy dùng Chrome, Edge hoặc Safari. Dấu chấm được thêm mỗi khi bạn ngừng nói nên có thể sai chỗ. Chỉ nhận giọng từ micro, không nhận file ghi âm.

## Tạo văn bản mẫu (Lorem ipsum)

`/text/lorem-ipsum` · 🔒 Chạy trên máy bạn

Sinh đoạn văn giữ chỗ cho bản thiết kế hoặc trang web khi chưa có nội dung thật.

**Cách dùng**
1. Chọn **Lorem ipsum (Latin)** hoặc **Tiếng Việt giả**.
2. Nhập **Số lượng** và chọn **Đơn vị**: **Đoạn văn**, **Câu** hoặc **Từ**.
3. Chép ô **Kết quả** hoặc bấm **Tải về**. Bấm **Tạo lại** để có đoạn khác.

**Tuỳ chọn:** **Bắt đầu bằng “Lorem ipsum dolor sit amet…”** (chỉ cho bản Latin, bật sẵn) và **Bọc trong thẻ HTML `<p>`**; khi bọc thẻ, file tải về có đuôi `.html`.

**Lưu ý:** Tối đa 200 đoạn, 200 câu hoặc 5.000 từ mỗi lần. Bản tiếng Việt ghép ngẫu nhiên các cụm từ thông dụng nên không có nghĩa trọn vẹn; trong bản này, một “từ” có thể là cụm hai tiếng như “gia đình”.

## Tạo chữ kiểu

`/text/fancy` · 🔒 Chạy trên máy bạn

Đổi chữ thường thành chữ đậm, nghiêng, viết tay, Gothic, khoanh tròn, lộn ngược… để dán vào bài đăng hoặc phần giới thiệu trên mạng xã hội.

**Cách dùng**
1. Gõ vào ô **Văn bản của bạn**.
2. Xem 24 kiểu chữ hiện ngay bên dưới.
3. Bấm nút chép ở kiểu bạn thích rồi dán vào nơi cần dùng.

**Lưu ý:** Đây là các ký tự Unicode đặc biệt, không phải phông chữ. Dấu tiếng Việt được giữ nhưng có thể lệch ở một số phông; chữ “đ” và ký tự không có bản kiểu được giữ nguyên. Trình đọc màn hình có thể không đọc được chữ kiểu, nên tránh dùng cho thông tin quan trọng.

## Sửa lỗi font tiếng Việt

`/text/vietnamese-font` · 🔒 Chạy trên máy bạn

Đổi văn bản cũ bị hiện sai như “ViÖt Nam”, “Vieät Nam” sang Unicode và ngược lại. Hỗ trợ TCVN3 (ABC), VNI-Windows và VIQR.

**Cách dùng**
1. Chọn **Bảng mã cũ → Unicode**, **Unicode → bảng mã cũ** hoặc **Dựng sẵn ↔ tổ hợp**.
2. Dán nội dung vào ô nhập. Khi đổi sang Unicode, bảng mã mặc định là **Tự nhận diện**.
3. Chép ô **Kết quả** hoặc bấm **Tải về**.

**Tuỳ chọn:** **Dùng làm đầu vào** đưa kết quả trở lại ô nhập để đổi tiếp. Dạng Unicode gồm dựng sẵn (NFC, khuyên dùng), tổ hợp và tách hết dấu (NFD).

**Lưu ý:** Nếu nhận diện sai, hãy chọn bảng mã bằng tay. TCVN3 không phân biệt chữ hoa có dấu nên có thể phải sửa lại chữ hoa. Khi đổi sang bảng mã cũ, cần chọn đúng font .VnTime hoặc VNI-Times trong Word để hiện đúng.

## Bỏ dấu tiếng Việt

`/text/remove-diacritics` · 🔒 Chạy trên máy bạn

Bỏ dấu tiếng Việt (cả đ → d) hoặc tạo slug cho đường dẫn, tên file, mã sản phẩm.

**Cách dùng**
1. Chọn **Chỉ bỏ dấu** hoặc **Tạo slug**.
2. Dán nội dung vào ô **Văn bản có dấu**; mỗi dòng được xử lý riêng.
3. Chép kết quả hoặc bấm **Tải về**.

**Tuỳ chọn:** **Viết thường**, **Độ dài tối đa**. Với slug, ô **Nối bằng** cho chọn gạch ngang, gạch dưới, dấu chấm hoặc viết liền. Khi chỉ bỏ dấu, có thể tắt **Giới hạn độ dài cho từng dòng** để giới hạn áp dụng cho cả văn bản.

**Lưu ý:** **Chỉ bỏ dấu** giữ nguyên dấu câu và số, và cắt đúng số ký tự khi có giới hạn. Slug chỉ giữ chữ cái không dấu và chữ số, cắt ở ranh giới từ.

## Trích xuất email, link, số điện thoại

`/text/extract-contacts` · 🔒 Chạy trên máy bạn

Lọc email, đường link và số điện thoại từ một đoạn văn bản bất kỳ, tự bỏ mục trùng.

**Cách dùng**
1. Dán nội dung vào ô **Văn bản**.
2. Chọn **Định dạng số điện thoại**: số liền đầu 0, quốc tế +84 hoặc giữ nguyên.
3. Ở từng danh sách, bấm **Chép tất cả** hoặc **Tải về**.

**Tuỳ chọn:** **Sắp xếp theo ABC**; nếu tắt, kết quả theo thứ tự xuất hiện.

**Lưu ý:** Số Việt Nam được nhận khi là di động 10 số, cố định 11 số (đầu 02) hoặc tổng đài 1800/1900. Số nước ngoài phải có mã quốc gia với `+` hoặc `00` ở đầu. Link phải bắt đầu bằng `http://`, `https://`, `ftp://` hoặc `www.`; tên miền trơ như `congty.vn` không được nhận. Công cụ không kiểm tra email hay số có đang hoạt động không.

## Gộp dòng / bỏ ngắt dòng

`/text/join-lines` · 🔒 Chạy trên máy bạn

Nối các dòng bị ngắt giữa chừng khi chép từ PDF, hoặc gộp danh sách thành một dòng với dấu ngăn cách tuỳ chọn.

**Cách dùng**
1. Chọn **Giữ đoạn văn**, **Gộp tất cả thành một dòng** hoặc **Giữ nguyên dòng**.
2. Dán nội dung vào ô **Văn bản gốc**.
3. Chọn dấu ở **Nối bằng**, rồi chép kết quả hoặc bấm **Tải về**.

**Tuỳ chọn:** **Tự nhập…** dấu ngăn cách (`\t` là tab, `\n` là xuống dòng), **Thêm vào đầu mỗi dòng**, **Thêm vào cuối mỗi dòng**, gộp khoảng trắng thừa, xoá dòng trống (chỉ ở chế độ giữ nguyên dòng).

**Lưu ý:** **Giữ đoạn văn** nhận ra đoạn nhờ dòng trống ở giữa; nếu văn bản không có dòng trống, mọi thứ sẽ thành một đoạn. Tuỳ chọn **Nối chữ bị ngắt bằng gạch nối cuối dòng** bật sẵn và xoá luôn dấu gạch nối, kể cả gạch nối có thật.

## Thời gian đọc

`/text/reading-time` · 🔒 Chạy trên máy bạn

Ước tính một bài viết đọc mất bao lâu, nói mất bao lâu, kèm độ dài câu và độ dễ đọc. Hợp khi viết blog, kịch bản hoặc bài phát biểu.

**Cách dùng**
1. Dán bài vào ô **Văn bản**.
2. Chỉnh **Tốc độ đọc thầm** và **Tốc độ nói**, hoặc bấm mức có sẵn; mặc định 200 và 130 từ/phút.
3. Xem kết quả và mục **Độ dễ đọc**, gồm các câu dài trên 25 từ nên tách ra.

**Lưu ý:** Tốc độ nhận từ 20 đến 2.000 từ/phút. Với tiếng Việt, mỗi tiếng tính là một từ và độ dễ đọc chỉ dựa vào độ dài câu. Điểm Flesch và cấp lớp chỉ hiện khi văn bản không phải tiếng Việt; công thức này dành cho tiếng Anh.

## Soạn Markdown

`/text/markdown-editor` · 🔒 Chạy trên máy bạn

Viết Markdown và xem kết quả ngay bên cạnh, có bảng, danh sách việc và khối mã. Dùng để viết ghi chú, README hoặc tài liệu.

**Cách dùng**
1. Gõ vào ô **Markdown**, hoặc bấm **Mở file** để mở file `.md`, `.txt`.
2. Dùng thanh công cụ để định dạng; chọn **Soạn**, **Song song** hoặc **Xem trước**.
3. Bấm **Tải .md**, **Tải .html** hoặc **Chép HTML**.

**Tuỳ chọn:** Phím tắt Ctrl+B in đậm, Ctrl+I in nghiêng, Ctrl+K chèn liên kết (trên Mac dùng phím Command).

**Lưu ý:** Nội dung tự lưu trong trình duyệt này; xoá dữ liệu trang là mất, nên hãy tải file để giữ lâu dài. Tên file lấy từ tiêu đề đầu tiên. Khung xem trước bỏ các thẻ HTML không an toàn như script, iframe, style. Ảnh có địa chỉ web sẽ được trình duyệt tải từ địa chỉ đó khi xem trước.

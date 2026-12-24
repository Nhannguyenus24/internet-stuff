# Mã hoá & giải mã

Các công cụ đổi cách mã hoá văn bản (Base64, URL, Unicode, hex), băm và ký dữ liệu, tạo mật khẩu, khoá và mã định danh. Tất cả đều chạy trong trình duyệt, không gửi khoá hay mật khẩu đi đâu.

## Base64 Encode / Decode

`/encode/base64` · 🔒 Chạy trên máy bạn

Đổi văn bản hoặc file sang Base64 và giải mã ngược lại, đúng với tiếng Việt và emoji (UTF-8).

**Cách dùng**
1. Chọn **Mã hoá** hoặc **Giải mã**.
2. Nhập nội dung vào ô bên trái, chép kết quả bên phải. **Đảo chiều** dùng kết quả làm đầu vào.
3. Với ảnh, PDF hoặc file bất kỳ, kéo thả vào mục **Mã hoá một file**, rồi bấm **Chép toàn bộ** hoặc **Tải về dạng .txt**.

**Tuỳ chọn:** **Dạng URL-safe** cho văn bản; **Kèm tiền tố data: URI** cho file.

**Lưu ý:** giải mã nhận cả Base64 chuẩn lẫn URL-safe nhưng chỉ ra văn bản UTF-8; chuỗi Base64 của ảnh hay file nhị phân sẽ báo lỗi. Với file, ô kết quả chỉ hiện 100.000 ký tự đầu, nút chép và tải vẫn lấy đủ. Base64 không phải mã hoá bảo mật.

## URL Encode / Decode

`/encode/url` · 🔒 Chạy trên máy bạn

Đổi ký tự đặc biệt và chữ có dấu thành dạng `%XX` để đặt vào URL, hoặc đọc lại một URL đã mã hoá.

**Cách dùng**
1. Chọn **Mã hoá giá trị** cho giá trị của một tham số, **Mã hoá cả URL** cho cả địa chỉ, hoặc **Giải mã**.
2. Nhập nội dung vào ô bên trái, chép kết quả bên phải.
3. Bấm **Đảo chiều — dùng kết quả làm đầu vào** nếu muốn kiểm tra lại.

**Tuỳ chọn:** **Coi dấu + là dấu cách (kiểu form/query string)** khi giải mã (bật sẵn). Tắt đi nếu dấu `+` là ký tự thật.

**Lưu ý:** **Mã hoá giá trị** đổi cả `/ ? & =`, còn **Mã hoá cả URL** giữ nguyên các ký tự này. Chọn nhầm kiểu là lỗi hay gặp khi giá trị có dấu `&`.

## HTML Entity Encode / Decode

`/encode/html-entity` · 🔒 Chạy trên máy bạn

Đổi các ký tự đặc biệt của HTML thành entity như `&lt;`, `&amp;` để hiện nguyên văn trên trang, hoặc giải mã ngược lại.

**Cách dùng**
1. Chọn **Mã hoá** hoặc **Giải mã**.
2. Nhập nội dung vào ô bên trái, hoặc bấm **Mẫu**.
3. Chép kết quả, hoặc bấm biểu tượng tải về để lưu thành file `.txt`.

**Tuỳ chọn:** **Mã hoá cả ký tự ngoài ASCII (dấu tiếng Việt, emoji) thành `&#x…;`** (tắt sẵn), dùng khi nơi nhận không xử lý đúng UTF-8.

**Lưu ý:** mặc định chỉ đổi `& < > " '` và khoảng trắng không ngắt (`&nbsp;`). Khi giải mã, công cụ hiểu entity có tên như `&copy;`, `&eacute;` và dạng số như `&#233;`, `&#xE9;`.

## JWT Decoder

`/encode/jwt` · 🔒 Chạy trên máy bạn

Đọc header, payload và thời hạn của một JSON Web Token mà không cần khoá. Token không được gửi đi đâu.

**Cách dùng**
1. Dán token vào ô **Token (JWT)**; có kèm chữ `Bearer` ở đầu cũng được.
2. Xem nhãn trạng thái: còn hạn, đã hết hạn, chưa có hiệu lực hoặc không có hạn, kèm thuật toán.
3. Đọc các mốc `iat`, `nbf`, `exp` theo giờ máy bạn và nội dung **Header**, **Payload**.

**Lưu ý:** công cụ không xác minh chữ ký. Ai cũng tạo được token với nội dung tuỳ ý, nên đừng tin token chỉ vì nó đọc được; để xác minh, dùng Tạo & ký JWT. Token mã hoá JWE (5 phần) không đọc được.

## Unicode Converter

`/encode/unicode` · 🔒 Chạy trên máy bạn

Đổi văn bản sang mã Unicode và ngược lại, xử lý đúng cả emoji. Dùng khi viết chuỗi trong mã nguồn hoặc tra mã của một ký tự.

**Cách dùng**
1. Chọn dạng đích **\uXXXX**, **U+XXXX**, **&#x…;**, hoặc chọn **Giải mã**.
2. Nhập nội dung vào ô bên trái, hoặc bấm **Mẫu**.
3. Chép kết quả; bấm **Đảo chiều** để đổi ngược lại.

**Tuỳ chọn:** **Đổi cả chữ cái ASCII thường (a–z, 0–9…)** cho dạng `\uXXXX` và `&#x…;` (tắt sẵn, chỉ đổi ký tự có dấu và emoji).

**Lưu ý:** với `\uXXXX`, emoji thành một cặp mã. Với `U+XXXX`, emoji ghép ra nhiều mã. Giải mã nhận lẫn lộn nhiều dạng, kể cả `\u{…}`, `\xXX`, `&#…;`; phần còn lại giữ nguyên.

## Hex Converter

`/encode/hex` · 🔒 Chạy trên máy bạn

Đổi văn bản sang dãy byte hex (UTF-8) và ngược lại, kèm bộ đổi số giữa thập phân, hex, nhị phân và bát phân.

**Cách dùng**
1. Chọn **Văn bản → Hex** hoặc **Hex → Văn bản**.
2. Nhập nội dung vào ô bên trái, chép kết quả bên phải.
3. Để đổi một con số, xuống mục **Đổi hệ đếm**, gõ vào ô bất kỳ; các ô khác tự cập nhật.

**Tuỳ chọn:** **Ngăn cách byte** bằng dấu cách (mặc định), viết liền, dấu hai chấm hoặc tiền tố `0x`; **Chữ HOA**.

**Lưu ý:** khi giải mã, dấu cách, `:`, `-`, dấu phẩy và tiền tố `0x`, `\x` được bỏ qua; số chữ số hex phải chẵn và dữ liệu phải là văn bản UTF-8. Đổi hệ đếm chỉ nhận số nguyên, lớn tuỳ ý, có thể âm.

## Tạo mật khẩu

`/encode/password` · 🔒 Chạy trên máy bạn

Sinh mật khẩu ngẫu nhiên hoặc cụm từ dễ nhớ bằng bộ sinh số ngẫu nhiên an toàn của trình duyệt, kèm đánh giá độ mạnh.

**Cách dùng**
1. Chọn **Mật khẩu** hoặc **Cụm từ**.
2. Kéo thanh **Độ dài** (4–128, mặc định 20) hoặc **Số từ** (3–12, mặc định 5).
3. Chọn **Số lượng**, bấm **Tạo lại** nếu muốn bộ khác, rồi chép từng dòng hoặc **Chép tất cả**.

**Tuỳ chọn:** bật tắt chữ hoa, chữ thường, chữ số, ký hiệu; **Bỏ ký tự dễ nhầm**; với cụm từ có **Ký tự nối**, **Viết hoa chữ đầu**, **Thêm một số**.

**Lưu ý:** cụm từ lấy từ danh sách 454 từ tiếng Anh, nên nhìn chỉ số bit entropy để chọn đủ số từ. Trang không có chức năng lưu mật khẩu; hãy chép vào trình quản lý mật khẩu trước khi đóng.

## Tạo mã Hash

`/encode/hash` · 🔒 Chạy trên máy bạn

Tính MD5, SHA-1, SHA-256, SHA-384, SHA-512 cho văn bản hoặc file, và so với mã có sẵn. Dùng để kiểm tra file tải về có nguyên vẹn không.

**Cách dùng**
1. Chọn **Văn bản** hoặc **File**, rồi nhập nội dung hoặc kéo thả file.
2. Chép mã cần dùng trong danh sách kết quả.
3. Để kiểm tra, dán mã vào ô **So khớp với mã hash**; thuật toán khớp sẽ được tô xanh.

**Tuỳ chọn:** hiện dạng `hex`, `HEX` hoặc `Base64`; bật **HMAC** và nhập **Khoá bí mật** để tính HMAC.

**Lưu ý:** cả file được nạp vào bộ nhớ, nên file quá lớn có thể không đọc được. MD5 và SHA-1 chỉ nên dùng để kiểm tra file, không dùng cho mật khẩu hay chữ ký.

## Tạo UUID

`/encode/uuid` · 🔒 Chạy trên máy bạn

Sinh UUID/GUID hàng loạt, bản v4 (ngẫu nhiên) hoặc v7 (tăng dần theo thời gian), và đọc thông tin của một UUID.

**Cách dùng**
1. Chọn **v4** hoặc **v7** và **Số lượng** (1 đến 1.000, mặc định 10).
2. Chép danh sách, bấm **Tải về** (`uuid.txt`), hoặc **Tạo lại** để có bộ mới.
3. Để đọc một UUID, dán vào mục **Kiểm tra / đọc UUID**.

**Tuỳ chọn:** **Chữ hoa**, **Có dấu gạch ngang** (bật sẵn), **Ngoặc nhọn {…}**.

**Lưu ý:** phần đọc cho biết phiên bản, biến thể và thời điểm tạo nếu là v1, v6 hoặc v7; bản v4 không chứa thời gian. UUID v7 để lộ thời điểm tạo, nên cân nhắc khi dùng làm mã công khai.

## Tạo HMAC

`/encode/hmac` · 🔒 Chạy trên máy bạn

Tính mã xác thực HMAC cho một thông điệp với khoá bí mật, và kiểm tra chữ ký webhook nhận được. Có MD5, SHA-1, SHA-256, SHA-384 và SHA-512.

**Cách dùng**
1. Nhập **Thông điệp** và **Khoá bí mật**; chọn đúng dạng của mỗi ô: **Văn bản**, **Hex** hoặc **Base64**.
2. Chép kết quả của thuật toán cần dùng.
3. Để kiểm tra, dán chữ ký vào ô **Kiểm tra chữ ký HMAC**; dán nguyên dạng `sha256=…` cũng được.

**Tuỳ chọn:** kết quả dạng hex, HEX, Base64, Base64URL; **Khoá ngẫu nhiên** tạo khoá 32 byte dạng hex.

**Lưu ý:** nếu chữ ký không khớp, hãy xem lại khoảng trắng và xuống dòng trong thông điệp, cũng như dạng của khoá: cùng một chuỗi nhưng đọc là văn bản hay hex cho kết quả khác nhau.

## Bcrypt hash & kiểm tra

`/encode/bcrypt` · 🔒 Chạy trên máy bạn

Băm mật khẩu bằng bcrypt với cost tuỳ chọn, và kiểm tra một mật khẩu có khớp với mã bcrypt đã có hay không.

**Cách dùng**
1. Ở mục **Tạo mã bcrypt**, nhập **Mật khẩu**, kéo thanh **Cost** (4–17, mặc định 10), rồi bấm **Tạo hash**.
2. Để đối chiếu, nhập **Mật khẩu** và **Mã bcrypt** ở mục **Kiểm tra mật khẩu**, rồi bấm **Kiểm tra**.

**Tuỳ chọn:** **Tiền tố** `$2b$` (chuẩn), `$2a$` hoặc `$2y$` (PHP).

**Lưu ý:** cost tăng 1 thì thời gian gấp đôi; trang ước tính thời gian trên máy bạn và có nút **Huỷ**. Bcrypt chỉ dùng 72 byte đầu của mật khẩu. Mỗi lần tạo ra một mã khác nhau do muối ngẫu nhiên, nên phải dùng phần kiểm tra thay vì so hai mã với nhau.

## Mã 2FA (TOTP)

`/encode/totp` · 🔒 Chạy trên máy bạn

Xem mã xác thực hai lớp từ khoá bí mật như ứng dụng Authenticator, hoặc tạo khoá mới kèm mã QR để thử tính năng 2FA.

**Cách dùng**
1. Nhập vào ô **Khoá Base32 hoặc địa chỉ otpauth://**, bấm **Quét ảnh QR**, hoặc dán ảnh QR bằng Ctrl/⌘ + V. Muốn khoá mới thì bấm **Tạo khoá mới**.
2. Chép mã đang hiện trước khi hết giờ đếm ngược.
3. Để thêm vào điện thoại, quét mã QR ở cuối trang hoặc bấm **Tải PNG**.

**Tuỳ chọn:** TOTP hoặc HOTP, SHA1/SHA256/SHA512, 6 hoặc 8 số, **Chu kỳ**; nhiều ứng dụng chỉ hỗ trợ đủ SHA1, 6 số, 30 giây.

**Lưu ý:** mã phụ thuộc đồng hồ máy bạn. Không đọc được mã xuất hàng loạt của Google Authenticator (`otpauth-migration://`). Trang không lưu khoá.

## Tạo cặp khoá RSA / SSH

`/encode/keypair` · 🔒 Chạy trên máy bạn

Sinh cặp khoá Ed25519, RSA (2048, 3072, 4096 bit) hoặc ECDSA (P-256, P-384, P-521) cho SSH, máy chủ hay ký dữ liệu.

**Cách dùng**
1. Chọn **Loại khoá** (mặc định Ed25519) và điền **Chú thích (comment)**.
2. Bấm **Tạo cặp khoá**.
3. Mở thẻ **OpenSSH**, **PEM** hoặc **JWK**, rồi chép hoặc tải khoá công khai và khoá riêng.

**Tuỳ chọn:** với RSA, thẻ PEM có thêm dạng **PKCS#1 (RSA)** cho phần mềm cũ.

**Lưu ý:** khoá riêng không được đặt mật khẩu và không được lưu sau khi đóng trang, nên hãy tải về ngay và giữ kín. Có thể thêm mật khẩu bằng `ssh-keygen -p -f`. Nếu trình duyệt chưa hỗ trợ Ed25519, trang chuyển sang ECDSA P-256.

## Tạo & ký JWT

`/encode/jwt-sign` · 🔒 Chạy trên máy bạn

Soạn và ký JSON Web Token để thử API, hoặc xác minh chữ ký của một token. Hỗ trợ HS, RS, PS, ES (256/384/512) và EdDSA.

**Cách dùng**
1. Chọn **Thuật toán**, sửa **Header** và **Payload**; các nút như **exp +1 giờ** điền sẵn mốc thời gian.
2. Nhập khoá, hoặc bấm **Khoá ngẫu nhiên** / **Tạo cặp khoá mẫu**. Token hiện ngay ở ô **Token (JWT)**.
3. Để xác minh, dán token và khoá vào mục **Xác minh chữ ký**, hoặc bấm **Đem đi xác minh**.

**Lưu ý:** `alg` trong header luôn theo thuật toán đã chọn. Đổi sang thuật toán cần loại khoá khác sẽ xoá khoá đang nhập. Khoá bất đối xứng nhận PEM hoặc JWK, chưa nhận định dạng OpenSSH hay khoá có mật khẩu. Token dùng `alg` là `none` bị từ chối.

## Tạo ULID, NanoID

`/encode/ulid` · 🔒 Chạy trên máy bạn

Sinh ULID (sắp xếp được theo thời gian) hoặc NanoID ngắn gọn, kèm ước tính xác suất trùng.

**Cách dùng**
1. Chọn **ULID** hoặc **NanoID** và **Số lượng** (1 đến 10.000).
2. Với NanoID, chọn **Bảng ký tự** và kéo **Độ dài** (4–64, mặc định 21).
3. Chép danh sách hoặc bấm **Tải về**; bấm **Tạo lại** để có bộ mới.
4. Để đọc thời điểm tạo của một ULID, dán vào mục **Đọc ULID**.

**Tuỳ chọn:** **Chữ thường** cho ULID; bảng ký tự **Tuỳ chỉnh…** từ 2 đến 256 ký tự khác nhau; **Tốc độ sinh** để ước tính bao lâu thì có 1% khả năng trùng.

**Lưu ý:** NanoID ngắn hoặc ít loại ký tự dễ trùng hơn nhiều, hãy xem mục **Xác suất trùng** trước khi chọn độ dài. ULID để lộ thời điểm tạo.

# Lập trình

Nhóm này có một công cụ: trình soạn thảo để viết, chạy và tải code về ngay trong trình duyệt. Một số ngôn ngữ chạy trên máy bạn, số khác được biên dịch trên máy chủ bên ngoài.

## IDE trực tuyến

`/code/ide` · 🌐 Có kết nối ra ngoài: Java, Go, Rust, C#, Bash, Perl, Haskell, R, Scala, Pascal và C/C++ chế độ GCC gửi code, file kèm (cùng ngôn ngữ, `.h`, `.hpp`, `.txt`) và dữ liệu vào tới wandbox.org khi bấm **Chạy**; Python, Ruby, PHP chỉ tải trình chạy từ jsDelivr

Viết và chạy code của 19 ngôn ngữ mà không cần cài đặt.

**Cách dùng**
1. Bấm **File mới** và chọn ngôn ngữ, **Mở file** từ máy, hoặc chọn trong **Ví dụ**. Đuôi file quyết định ngôn ngữ.
2. Nếu chương trình cần đọc bàn phím, nhập trước nội dung ở thẻ **Dữ liệu vào**.
3. Bấm **Chạy** (Ctrl/⌘ + Enter) và xem thẻ **Kết quả**; bấm **Dừng** nếu cần.
4. Bấm **Tải file** (Ctrl/⌘ + S) hoặc **Tải cả dự án (.zip)** khi có từ hai file.

**Tuỳ chọn:** với C/C++, chọn **Trên máy (cơ bản)** hoặc **GCC (online)**. Dự án tự lưu trong trình duyệt này.

**Lưu ý:** Python, JavaScript, TypeScript, Lua, Ruby, PHP, SQL và C/C++ cơ bản chạy trên máy, giới hạn 15 giây; chạy online giới hạn 90 giây. C/C++ trên máy chỉ có một phần thư viện chuẩn, chưa có `string`, `vector`. TypeScript không được kiểm tra kiểu. JavaScript, TypeScript, PHP, SQL và C/C++ trên máy chỉ chạy file đang mở, không nạp file khác trong dự án. Mỗi lần chạy SQL là một CSDL SQLite trống. File mở vào tối đa 1 MB.

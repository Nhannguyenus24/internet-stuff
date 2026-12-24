# Ngẫu nhiên

Các công cụ bốc thăm, chia đội, tạo số và dữ liệu ngẫu nhiên. Tất cả chạy trong trình duyệt; danh sách tên chỉ lưu trên máy bạn.

## Vòng quay ngẫu nhiên

`/random/wheel` · 🔒 Chạy trên máy bạn

Quay vòng để chọn ngẫu nhiên một tên hoặc một lựa chọn. Dùng cho bốc thăm, trò chơi, lớp học.

**Cách dùng**
1. Nhập **Danh sách**, mỗi dòng một mục.
2. Bấm **Quay** hoặc bấm thẳng vào vòng quay.
3. Khi có kết quả, chọn **Quay tiếp**, **Đóng** hoặc **Bỏ khỏi vòng quay** để người trúng không bị chọn lại.

**Tuỳ chọn:** **Xáo trộn**, **Sắp xếp**, **Xoá hết** danh sách. Mục **Kết quả đã quay** giữ 50 lần gần nhất và chép được.

**Lưu ý:** Dùng tối đa 1.000 mục đầu tiên. Tên ghi hai dòng thì có hai lát, tức là cơ hội gấp đôi. Khi có quá nhiều mục, lát quá mỏng sẽ không hiện chữ nhưng vẫn được chọn bình thường. Danh sách tự lưu trên trình duyệt, còn lịch sử quay mất khi tải lại trang.

## Bốc thăm tên & chia đội

`/random/teams` · 🔒 Chạy trên máy bạn

Bốc ngẫu nhiên một hay nhiều người không trùng nhau, hoặc chia danh sách thành các đội.

**Cách dùng**
1. Nhập **Danh sách tên**, mỗi dòng một tên.
2. Ở **Cách chọn**, chọn **Bốc thăm**, **Chia theo số đội** hoặc **Chia theo số người mỗi đội**, rồi nhập con số tương ứng.
3. Bấm **Bốc thăm** hoặc **Chia đội**; bấm **Làm lại** để bốc lại, **Chép kết quả** để gửi đi.

**Tuỳ chọn:** **Bỏ tên trùng nhau** bật sẵn; hãy tắt nếu nhóm có hai người cùng tên.

**Lưu ý:** Chia theo số đội thì các đội chênh nhau tối đa 1 người. Chia theo số người mỗi đội thì đội cuối có thể ít người hơn hẳn. Danh sách được lưu trên trình duyệt này, kết quả thì không.

## Đua ngẫu nhiên

`/random/race` · 🔒 Chạy trên máy bạn

Cho cả nhóm chạy đua trên màn hình rồi ra bảng xếp hạng. Một cách vui để bốc thăm hoặc chia thứ tự.

**Cách dùng**
1. Nhập **Danh sách tay đua**, mỗi dòng một tên (2–100 tên).
2. Chọn **Kiểu đua** (capybara, ngựa, vịt, xe, chạy bộ, ốc sên, rùa) và thời lượng 10, 20 hoặc 40 giây.
3. Bấm **Bắt đầu đua**; muốn bỏ qua phần chạy thì bấm **Xem kết quả ngay**.
4. Bấm **Chép bảng xếp hạng** hoặc **Đua lại**.

**Lưu ý:** Thứ hạng được bốc ngẫu nhiên ngay khi xuất phát, ai cũng có cơ hội như nhau; chướng ngại vật chỉ để thêm kịch tính. Tên trùng chỉ tính một lần. Nếu máy bật chế độ giảm chuyển động, cuộc đua rút còn 5 giây.

## Tạo số ngẫu nhiên

`/random/number` · 🔒 Chạy trên máy bạn

Sinh một hay nhiều số ngẫu nhiên trong khoảng bạn chọn, số nguyên hoặc thập phân.

**Cách dùng**
1. Nhập **Từ (nhỏ nhất)**, **Đến (lớn nhất)** và **Số lượng**; cả hai đầu đều có thể được chọn.
2. Bấm **Tạo số**, và **Tạo lại** nếu muốn số khác.
3. Chọn cách **Ngăn cách** (xuống dòng, dấu phẩy, dấu cách) rồi bấm **Chép**.

**Tuỳ chọn:** **Chữ số thập phân** (0–6), **Sắp xếp** tăng hoặc giảm, **Không trùng nhau** (bật sẵn).

**Lưu ý:** Tối đa 10.000 số mỗi lần. Khi bật không trùng nhau, số lượng không được vượt quá số giá trị có trong khoảng. Gõ số liền nhau: `1.000` bị hiểu là 1, hãy gõ `1000`. Số được sinh bằng bộ sinh ngẫu nhiên an toàn (crypto) của trình duyệt.

## Tung đồng xu & đổ xúc xắc

`/random/coin-dice` · 🔒 Chạy trên máy bạn

Tung đồng xu sấp ngửa hoặc đổ xúc xắc khi không có đồ thật trong tay, ví dụ để chọn nhanh hoặc chơi board game.

**Cách dùng**
1. Ở mục **Tung đồng xu**, bấm **Tung**; số lần và tỉ lệ **Ngửa**, **Sấp** được cộng dồn.
2. Ở mục **Đổ xúc xắc**, chọn **Số xúc xắc** (1–20) và **Loại xúc xắc** (4, 6, 8, 10, 12 hoặc 20 mặt), rồi bấm **Đổ** để xem từng viên và **Tổng**.
3. Bấm **Đặt lại** ở từng mục để xoá thống kê.

**Lưu ý:** Mỗi mục giữ 20 lần gần nhất; tải lại trang là mất. Các viên trong một lần đổ luôn cùng loại; muốn trộn d6 với d20 thì đổ hai lần. Kết quả dùng bộ sinh ngẫu nhiên an toàn (crypto) của trình duyệt.

## Tạo dữ liệu giả

`/random/mock-data` · 🔒 Chạy trên máy bạn

Sinh tới 10.000 dòng dữ liệu thử (họ tên, email, số điện thoại, địa chỉ Việt Nam, ngày, UUID…) để kiểm thử phần mềm.

**Cách dùng**
1. Bấm một **Mẫu**: **Người dùng**, **Đơn hàng**, **Công ty**, hoặc tự **Thêm trường**; đặt **Tên cột** và **Kiểu dữ liệu**.
2. Nhập **Số dòng**, chọn **Ngôn ngữ dữ liệu**.
3. Chọn **JSON**, **CSV** hoặc **SQL INSERT**, rồi bấm **Chép tất cả** hoặc nút tải.

**Tuỳ chọn:** Tỉ lệ ô **Trống**, JSON Lines, dấu phân cách và BOM cho CSV, tên bảng và **Kèm CREATE TABLE** cho SQL.

**Lưu ý:** Cùng **Hạt giống (seed)** và cùng cấu hình thì ra cùng dữ liệu. Khung kết quả chỉ hiện 100 dòng đầu, còn chép và tải lấy đủ. Email, số điện thoại sinh ngẫu nhiên có thể trùng với người thật, nên đừng gửi tin tới đó. Bấm mẫu sẽ thay hết các trường đang có. Cấu hình được lưu trên trình duyệt.

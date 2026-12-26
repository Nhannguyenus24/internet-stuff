# Ngày & giờ

Các công cụ đổi thời gian, tính ngày, lịch âm dương và đồng hồ. Tất cả chạy trong trình duyệt và dùng giờ trên máy bạn.

## Đổi Unix timestamp

`/datetime/unix` · 🔒 Chạy trên máy bạn

Đổi qua lại giữa Unix timestamp và ngày giờ đọc được. Dùng khi xem log, dữ liệu API hoặc cơ sở dữ liệu.

**Cách dùng**
1. Ở mục **Timestamp → ngày giờ**, nhập số vào ô **Timestamp** hoặc bấm **Lấy hiện tại**.
2. Xem giờ máy bạn, UTC, ISO 8601 và khoảng cách tương đối so với hiện tại.
3. Để đổi ngược, chọn ngày ở mục **Ngày giờ → timestamp** và chọn **Giờ máy bạn** hoặc **UTC**.

**Tuỳ chọn:** Đơn vị **Giây**, **Mili giây**, **Micro giây**, **Nano giây** hoặc **Tự nhận diện**.

**Lưu ý:** Tự nhận diện dựa vào số chữ số: đến 11 chữ số là giây, 12–14 là mili giây, 15–17 là micro giây, nhiều hơn là nano giây. Với mốc rất gần năm 1970, hãy chọn đơn vị bằng tay.

## Đổi múi giờ

`/datetime/timezone` · 🔒 Chạy trên máy bạn

Xem một thời điểm ở nơi này là mấy giờ ở những nơi khác, tính đúng cả giờ mùa hè. Hợp để hẹn họp với người ở nước ngoài.

**Cách dùng**
1. Chọn **Ngày giờ**, hoặc bấm **Bây giờ**.
2. Chọn múi giờ gốc ở **Tại múi giờ** (mặc định là múi giờ của máy).
3. Thêm hoặc bớt nơi cần xem ở **Đổi sang các múi giờ**.

**Lưu ý:** Danh sách dùng tên vùng chuẩn bằng tiếng Anh, thường theo thành phố lớn; hãy gõ “Ho Chi Minh”, “Tokyo”, “Paris”. Nhãn “+1 ngày” hoặc “−1 ngày” cho biết nơi đó đã sang ngày khác. Khi giờ bạn chọn không tồn tại hoặc xảy ra hai lần do đổi giờ mùa hè, công cụ sẽ cảnh báo và nói rõ đã lấy thời điểm nào.

## Tính ngày

`/datetime/date-calc` · 🔒 Chạy trên máy bạn

Đếm số ngày giữa hai mốc, hoặc cộng/trừ một khoảng thời gian từ một ngày.

**Cách dùng**
1. Ở mục **Khoảng cách giữa hai ngày**, chọn **Từ ngày** và **Đến ngày** để xem số năm, tháng, tuần, ngày và số ngày thứ Hai–thứ Sáu.
2. Ở mục **Cộng / trừ ngày**, chọn **Ngày bắt đầu**, chọn **Cộng thêm** hoặc **Trừ đi**, rồi nhập số năm, tháng, tuần, ngày.

**Tuỳ chọn:** **Tính cả ngày kết thúc** làm tổng số ngày tăng thêm 1.

**Lưu ý:** Số ngày làm việc ở đây chưa trừ ngày lễ; muốn trừ lễ Tết, dùng công cụ Tính ngày làm việc. Năm và tháng được cộng trước, rồi mới đến tuần và ngày. Nếu tháng đích không có ngày tương ứng thì lấy ngày cuối tháng: 31/1 cộng 1 tháng thành 28/2 hoặc 29/2.

## Tính tuổi

`/datetime/age` · 🔒 Chạy trên máy bạn

Tính tuổi chính xác theo năm, tháng, ngày, kèm số ngày đã sống, thứ trong tuần lúc sinh và sinh nhật kế tiếp.

**Cách dùng**
1. Chọn **Ngày sinh**.
2. Đổi **Tính đến ngày** nếu muốn biết tuổi tại một thời điểm khác; mặc định là hôm nay.
3. Xem các ô kết quả bên dưới.

**Lưu ý:** Đây là tuổi dương lịch, không phải tuổi mụ. Người sinh ngày 29/2 được tính sinh nhật vào 28/2 ở năm không nhuận. **Tổng số giờ** chỉ là xấp xỉ, bằng số ngày nhân 24, vì công cụ không hỏi giờ sinh. Ngày sinh phải trước hoặc bằng ngày tính.

## Hẹn giờ đếm ngược

`/datetime/timer` · 🔒 Chạy trên máy bạn

Đếm ngược và báo chuông khi hết giờ. Dùng khi nấu ăn, làm bài thi, thuyết trình.

**Cách dùng**
1. Nhập **Giờ**, **Phút**, **Giây** rồi bấm **Bắt đầu**, hoặc bấm một mốc có sẵn (1 phút đến 1 giờ) để chạy ngay.
2. Khi đang chạy, dùng **Tạm dừng**, **Thêm 1 phút** hoặc **Đặt lại**.
3. Hết giờ, bấm **Tắt chuông**.

**Tuỳ chọn:** **Bật thông báo khi hết giờ**, **Toàn màn hình**. Phím Space để bắt đầu/tạm dừng, R để đặt lại.

**Lưu ý:** Chuông kêu khoảng 10 giây. Đồng hồ vẫn đúng khi bạn chuyển tab và thời gian còn lại hiện trên tiêu đề tab, nhưng phải để tab mở. Tải lại trang sẽ mất lần đếm đang chạy; chỉ thời lượng đã nhập được nhớ.

## Đồng hồ bấm giờ

`/datetime/stopwatch` · 🔒 Chạy trên máy bạn

Bấm giờ tới phần trăm giây và ghi lại từng vòng. Dùng khi chạy bộ, tập luyện hoặc đo thời gian một công việc.

**Cách dùng**
1. Bấm **Bắt đầu**.
2. Bấm **Ghi vòng** mỗi khi xong một vòng.
3. Bấm **Dừng**, sau đó **Tiếp tục** hoặc **Đặt lại**.
4. Bấm **Chép CSV** để dán bảng các vòng vào Excel hoặc Google Sheets.

**Tuỳ chọn:** **Toàn màn hình**. Phím tắt: Space bắt đầu/dừng, L ghi vòng, R đặt lại.

**Lưu ý:** Từ hai vòng trở lên, vòng nhanh nhất và chậm nhất được đánh dấu. **Đặt lại** xoá luôn các vòng đã ghi. Kết quả không được lưu, nên hãy chép trước khi tải lại hoặc đóng trang.

## Đồng hồ Pomodoro

`/datetime/pomodoro` · 🔒 Chạy trên máy bạn

Chia công việc thành các phiên tập trung xen kẽ giờ nghỉ, có chuông khi chuyển pha.

**Cách dùng**
1. Bấm **Bắt đầu** để vào phiên **Tập trung**.
2. Hết phiên, đồng hồ tự sang **Nghỉ ngắn**; sau đủ số phiên thì sang **Nghỉ dài**.
3. Dùng **Tạm dừng**, **Bỏ qua pha này** hoặc **Làm lại từ đầu** khi cần.

**Tuỳ chọn:** Mặc định tập trung 25 phút, nghỉ ngắn 5, nghỉ dài 15, nghỉ dài sau mỗi 4 phiên; sửa được ở **Cài đặt**. Có thể tắt **Tự chạy pha tiếp theo** và **Chuông khi chuyển pha**, hoặc bật thông báo. Phím Space để bắt đầu/tạm dừng.

**Lưu ý:** Chỉ phiên tập trung chạy đến hết giờ mới được đếm là một phiên đã xong. Bỏ qua phiên tập trung sẽ sang nghỉ ngắn mà không tăng số phiên. Cài đặt được lưu trên trình duyệt, còn số phiên sẽ về 0 khi tải lại trang.

## Đổi lịch âm dương

`/datetime/lunar` · 🔒 Chạy trên máy bạn

Đổi ngày dương sang âm và ngược lại theo lịch Việt Nam (UTC+7), kèm can chi, tiết khí, giờ hoàng đạo và ngày lễ.

**Cách dùng**
1. Ở **Dương lịch → Âm lịch**, chọn **Ngày dương lịch** hoặc bấm **Hôm nay**.
2. Xem lịch tháng ở giữa trang; bấm vào một ngày để xem chi tiết.
3. Để đổi ngược, nhập **Ngày**, **Tháng**, **Năm âm lịch** ở **Âm lịch → Dương lịch**.

**Tuỳ chọn:** Đánh dấu **Tháng nhuận** khi cần; ô này chỉ bật nếu tháng đã chọn có nhuận.

**Lưu ý:** Hỗ trợ năm 1800–2199. Trong lịch tháng, dấu `*` là tháng nhuận, màu đỏ là Chủ nhật và ngày nghỉ lễ. Lịch tính theo thuật toán của Hồ Ngọc Đức; lịch Trung Quốc (UTC+8) đôi khi lệch một ngày hoặc khác tháng nhuận.

## Tính ngày làm việc

`/datetime/working-days` · 🔒 Chạy trên máy bạn

Đếm ngày làm việc giữa hai ngày, hoặc tìm ngày sau N ngày làm việc, có trừ cuối tuần và lễ Tết Việt Nam.

**Cách dùng**
1. Chọn **Từ ngày** và **Đến ngày** để đếm (tính cả hai đầu).
2. Hoặc ở **Cộng / trừ ngày làm việc**, chọn **Ngày bắt đầu** và nhập **Số ngày làm việc**; không tính chính ngày bắt đầu.
3. Chỉnh **Cài đặt** ở cuối trang cho khớp với nơi bạn làm.

**Tuỳ chọn:** Nghỉ thứ Bảy + Chủ nhật, chỉ Chủ nhật hoặc không nghỉ; nghỉ bù; ngày nghỉ Quốc khánh thứ hai là 1/9 hay 3/9; **Ngày nghỉ thêm** và ngày làm bù, mỗi dòng một ngày hoặc một khoảng.

**Lưu ý:** Ngày lễ theo Điều 112 Bộ luật Lao động 2019 (11 ngày), Tết tính ngày cuối năm âm lịch và mùng 1–4. Lịch hoán đổi do Chính phủ công bố từng năm phải tự nhập.

## Số tuần trong năm

`/datetime/week-number` · 🔒 Chạy trên máy bạn

Xem một ngày thuộc tuần thứ mấy theo chuẩn ISO 8601 và danh sách mọi tuần của một năm. Hợp khi lập kế hoạch hoặc báo cáo theo tuần.

**Cách dùng**
1. Chọn **Ngày** hoặc bấm **Hôm nay** để xem **Tuần ISO**, khoảng ngày và ngày thứ mấy trong năm.
2. Dùng hai mũi tên ở mục **Các tuần của năm** để đổi năm; bấm vào một tuần để xem chi tiết.
3. Bấm nút chép hoặc **CSV** để lấy danh sách tuần.

**Lưu ý:** Tuần ISO bắt đầu từ thứ Hai; tuần 1 là tuần chứa thứ Năm đầu tiên của năm. Vì vậy vài ngày đầu tháng 1 hoặc cuối tháng 12 có thể thuộc năm ISO khác. **Tuần kiểu Mỹ** được hiện riêng: bắt đầu từ Chủ nhật, tuần 1 chứa ngày 1/1.

## Đếm ngược tới ngày

`/datetime/countdown` · 🔒 Chạy trên máy bạn

Đếm ngày, giờ, phút, giây còn lại tới Tết, kỳ thi, đám cưới… và tạo link gửi cho người khác.

**Cách dùng**
1. Chọn nhanh **Tết Nguyên Đán**, **Năm mới**, **Giáng sinh**, hoặc tự nhập **Tên sự kiện** và **Ngày và giờ**.
2. Bấm **Chép liên kết** để gửi; người nhận mở ra thấy đúng sự kiện đó.

**Lưu ý:** Link chứa tên sự kiện và ngày giờ, nên đừng ghi thông tin riêng tư. Giờ tính theo múi giờ của máy đang xem: người ở nước khác sẽ thấy số giờ còn lại khác. Sự kiện đã qua thì hiện thời gian đã trôi qua. Trang không có chuông báo; cần chuông thì dùng Hẹn giờ đếm ngược.

# Thiết bị

Các bài kiểm tra micro, webcam, bàn phím, màn hình, chuột, loa, tay cầm và thông tin trình duyệt. Mọi thứ đo ngay trong trình duyệt; âm thanh và hình ảnh không được gửi đi đâu.

## Kiểm tra micro

`/device/mic` · 🔒 Chạy trên máy bạn

Xem micro có thu được tiếng không, to hay nhỏ, rồi ghi thử và nghe lại. Hữu ích trước buổi họp online.

**Cách dùng**
1. Bấm **Bật micro** và cho phép trình duyệt dùng micro.
2. Nói thử vài câu, nhìn thanh **Mức âm thanh**.
3. Bấm **Ghi 5 giây**, rồi nghe lại bằng trình phát hiện bên dưới.
4. Bấm **Tắt micro** khi xong.

**Tuỳ chọn:** chọn thiết bị ở ô **Micro**; bật/tắt **Khử tiếng vọng**, **Lọc tiếng ồn**, **Tự chỉnh âm lượng** (mặc định đều bật); xem **Dạng sóng** hoặc **Phổ tần số**.

**Lưu ý:** Tên thiết bị thường chỉ hiện sau khi cấp quyền. Muốn nghe âm thanh gốc của micro, hãy tắt cả ba công tắc xử lý. Trình duyệt chỉ cho dùng micro trên trang HTTPS hoặc localhost.

## Kiểm tra webcam

`/device/webcam` · 🔒 Chạy trên máy bạn

Xem hình từ webcam, độ phân giải và số khung hình/giây thực tế, chụp thử một ảnh.

**Cách dùng**
1. Bấm **Bật camera** và cho phép trình duyệt dùng camera.
2. Xem hình ở **Xem trước** và số liệu ở **Thông số**.
3. Bấm **Chụp ảnh** để tải về một ảnh PNG.
4. Bấm **Tắt camera** khi xong.

**Tuỳ chọn:** chọn **Camera** và **Độ phân giải mong muốn** từ 640 × 480 đến 4K (mặc định 1280 × 720). **Lật như gương** bật sẵn.

**Lưu ý:** Độ phân giải chỉ là mong muốn, camera có thể trả về mức khác; hãy xem dòng **Độ phân giải thực tế**. Ảnh chụp cũng bị lật khi **Lật như gương** đang bật, nên chữ sẽ ngược. Nếu không mở được, hãy đóng Zoom, Teams hoặc ứng dụng khác đang dùng camera.

## Kiểm tra bàn phím

`/device/keyboard` · 🔒 Chạy trên máy bạn

Bấm từng phím để tìm phím liệt hoặc kẹt. Trang cũng hiện `key`, `code`, `keyCode` của phím vừa bấm, tiện cho lập trình viên.

**Cách dùng**
1. Bấm vào bàn phím ảo nếu thấy dòng **Bấm vào đây rồi gõ phím để bắt đầu**.
2. Bấm lần lượt từng phím: phím đang giữ và phím đã thử có màu khác nhau.
3. Phím không đổi màu là phím chưa nhận; phím vẫn sáng như đang giữ dù đã thả tay có thể bị kẹt.
4. Bấm **Làm lại** để thử từ đầu.

**Lưu ý:** Phím Fn không gửi tín hiệu tới trình duyệt. Phím âm lượng và một số tổ hợp như Alt + Tab, Ctrl/⌘ + W do hệ thống giữ nên không thử được. Sơ đồ theo bàn phím kiểu Mỹ có phím số; phím ngoài sơ đồ hiện ở khung **Lịch sử**. Khi vùng thử đang nhận phím, Tab không chuyển sang ô khác, hãy dùng chuột để ra ngoài.

## Kiểm tra màn hình / điểm chết

`/device/screen` · 🔒 Chạy trên máy bạn

Phủ màu toàn màn hình để tìm điểm chết, điểm kẹt, hở sáng và banding; đo tần số quét thực tế. Nên làm khi mới mua màn hình, laptop hay điện thoại.

**Cách dùng**
1. Lau sạch màn hình, bấm **Bắt đầu toàn màn hình** hoặc chọn một mẫu bất kỳ.
2. Bấm chuột, phím → hoặc Space để sang mẫu kế; chuột phải hoặc ← để quay lại.
3. Nhìn kỹ từng vùng: chấm đen trên nền trắng là điểm chết, chấm sáng trên nền đen là điểm kẹt.
4. Bấm Esc để thoát.

**Tuỳ chọn:** phím H ẩn/hiện chú thích. **Đo lại tần số quét** chạy lại phép đo Hz.

**Lưu ý:** Tần số quét đo theo nhịp vẽ của trình duyệt, nên chế độ tiết kiệm pin có thể làm số thấp đi. Độ phân giải thực là ước tính, có thể lệch nếu hệ điều hành hoặc trình duyệt đang phóng to.

## Kiểm tra chuột

`/device/mouse` · 🔒 Chạy trên máy bạn

Thử từng nút chuột, phát hiện lỗi tự nhấp đúp, đếm con lăn và ước lượng polling rate.

**Cách dùng**
1. Trong **Vùng thử**, bấm từng nút: trái, giữa, phải, Back, Forward.
2. Bấm chậm từng cái nhiều lần, rồi xem cột **Nhấn dội (< 80 ms)**; số khác 0 là dấu hiệu công tắc bị mòn.
3. Lăn đều một chiều và xem bộ đếm **Con lăn**; chiều ngược lại cũng tăng là con lăn có vấn đề.
4. Di chuột nhanh theo vòng tròn vài giây để đo **Tần số gửi tín hiệu (polling rate)**.

**Lưu ý:** Chỉ thao tác trong vùng thử mới được tính. Trình duyệt có thể gộp sự kiện nên polling rate thường thấp hơn thực tế với chuột từ 2000 Hz trở lên. **Làm lại** xoá mọi số đếm.

## Kiểm tra loa trái phải

`/device/speaker` · 🔒 Chạy trên máy bạn

Kiểm tra loa hoặc tai nghe: đúng bên trái/phải, dải tần nghe được, tiếng rè và đấu ngược pha.

**Cách dùng**
1. Chỉnh âm lượng nhỏ trước (mặc định 30%).
2. Bấm **Trái**, **Phải**, **Cả hai** và nghe xem đúng bên không.
3. Bấm **Quét** để nghe từ 20 Hz đến 20 kHz; bấm **Không còn nghe thấy** khi hết nghe để ghi lại tần số.
4. Với loa rời, so **Cùng pha** và **Ngược pha** ở khung **Kiểm tra pha**.

**Tuỳ chọn:** thời lượng quét 8, 15, 30 hoặc 60 giây; **Máy phát âm** phát một tần số với bốn dạng sóng; **Nhiễu hồng** để so độ to hai loa; ô **Phát ra** chọn thiết bị nếu trình duyệt hỗ trợ.

**Lưu ý:** Âm cao mở to có thể gây khó chịu hoặc hại loa. Nút **Hiện tên thiết bị** xin quyền micro chỉ để trình duyệt cho xem tên loa, rồi tắt micro ngay.

## Kiểm tra tay cầm

`/device/gamepad` · 🔒 Chạy trên máy bạn

Kiểm tra nút, cò, cần analog và rung của tay cầm chơi game. Dùng khi nghi cần bị trôi hoặc trước khi mua tay cầm cũ.

**Cách dùng**
1. Cắm hoặc kết nối Bluetooth tay cầm, rồi bấm một nút bất kỳ để trang nhận ra.
2. Bấm hết các nút, bóp cò và xoay cần hết các hướng; trục tốt phải chạm gần ±1.
3. Thả tay khỏi cần, bấm **Đo độ trôi (thả tay khỏi cần 3 giây)** và xem vùng chết được gợi ý.
4. Bấm **Rung mạnh**, **Rung nhẹ** để thử rung.

**Tuỳ chọn:** thanh **Vùng chết hiển thị** từ 0 đến 40%, mặc định 10%, chỉ đổi vòng tròn trên hình chứ không chỉnh tay cầm.

**Lưu ý:** Độ lệch trên 0,1 khi thả tay được coi là trôi cần. Nút rung chỉ hiện khi trình duyệt báo hỗ trợ; Firefox và Safari thường không có. Tay cầm có bố cục riêng chỉ hiện số nút như `#0`, không có tên.

## Thông tin trình duyệt & thiết bị

`/device/browser-info` · 🔒 Chạy trên máy bạn

Tổng hợp trình duyệt, hệ điều hành, màn hình, GPU, ngôn ngữ, múi giờ, mạng, lưu trữ và các tính năng web được hỗ trợ. Dùng khi bộ phận hỗ trợ hỏi "bạn đang dùng máy gì".

**Cách dùng**
1. Mở trang và chờ thông tin hiện ra, không cần cấp quyền gì.
2. Bấm **Chép báo cáo** hoặc **Tải về .txt**.
3. Gửi báo cáo cho người cần hỗ trợ bạn.

**Lưu ý:** RAM và băng thông chỉ là ước lượng do trình duyệt báo; Firefox và Safari thường không cung cấp thông tin mạng. Phần tính năng chỉ dò xem API có tồn tại không, một số tính năng còn cần quyền hoặc phần cứng mới chạy. Báo cáo gồm chuỗi User-Agent, GPU và múi giờ, nên đọc lại trước khi đăng công khai.

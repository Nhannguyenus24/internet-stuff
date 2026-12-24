# Vị trí

Các công cụ làm việc với toạ độ: tính khoảng cách, đổi định dạng và xem trên bản đồ. Ô toạ độ nhận dạng thập phân, độ-phút-giây hoặc độ-phút thập phân, theo thứ tự vĩ độ rồi kinh độ.

## Tính khoảng cách

`/location/distance` · 🔒 Chạy trên máy bạn

Tính khoảng cách đường chim bay giữa hai toạ độ, kèm góc phương vị ban đầu và trung điểm. Dùng khi cần biết hai nơi cách nhau bao xa theo đường thẳng, không phải theo đường đi.

**Cách dùng**
1. Nhập toạ độ vào **Điểm A** và **Điểm B**, ví dụ `48.8584, 2.2945`. Có thể bấm nút **Dùng vị trí của tôi** ở cuối ô.
2. Đọc kết quả theo km, m, dặm và hải lý. Nên dùng số ở khung **Trên ellipsoid WGS-84 (Vincenty)**.
3. Xem thêm góc phương vị A → B và trung điểm ở khung dưới; trung điểm có nút chép.

**Tuỳ chọn:** nút **Đổi chỗ A và B** đảo hai điểm, góc phương vị đổi theo.

**Lưu ý:** Kết quả mặt cầu (haversine) có thể lệch tới khoảng 0,5%. Với hai điểm gần như đối xứng qua tâm Trái Đất, công thức Vincenty không ra kết quả nên chỉ còn số mặt cầu. Khi nhập chữ chỉ hướng, `N` là Bắc (North); muốn ghi hướng Nam hãy dùng `S`.

## Đổi toạ độ

`/location/convert` · 🔒 Chạy trên máy bạn

Đổi qua lại giữa độ thập phân, độ-phút-giây, độ-phút thập phân, UTM, Geohash và Plus Code (hệ WGS-84). Hữu ích khi mỗi ứng dụng hay thiết bị GPS dùng một kiểu ghi khác nhau.

**Cách dùng**
1. Gõ hoặc dán toạ độ vào ô ứng với định dạng bạn đang có, ví dụ **Độ thập phân (DD)** hoặc **UTM (WGS-84)**.
2. Các ô còn lại đổi theo ngay.
3. Bấm nút chép ở cuối ô cần lấy.

**Lưu ý:**
- Nhập Geohash (tối đa 12 ký tự) hay Plus Code sẽ lấy tâm của ô, không phải điểm chính xác ban đầu.
- Plus Code phải là mã đầy đủ như `8FW4V75V+9R`; mã rút gọn kèm tên thành phố không dùng được.
- UTM chỉ có cho vĩ độ từ 80° Nam đến 84° Bắc. Chữ sau số múi là dải vĩ độ, nên `54S` không có nghĩa là "nam bán cầu".

## Xem toạ độ trên bản đồ

`/location/map` · 🌐 Có kết nối ra ngoài: gửi toạ độ bạn nhập tới openstreetmap.org khi bấm "Xem bản đồ"

Hiện một toạ độ trên bản đồ OpenStreetMap và ghi lại toạ độ đó ở các định dạng khác. Dùng khi nhận được một dãy số và muốn biết đó là chỗ nào.

**Cách dùng**
1. Dán toạ độ vào ô **Toạ độ**.
2. Bấm **Xem bản đồ**. Trước khi bấm, không có gì được gửi đi.
3. Kéo thanh **Mức phóng** để phóng to hoặc thu nhỏ.
4. Chép toạ độ ở dạng cần dùng trong khung **Toạ độ này ở các định dạng khác**.

**Tuỳ chọn:** mức phóng từ 2 đến 18, mặc định 15. Nút **OpenStreetMap** và **Google Maps** mở điểm đó ở thẻ mới; khi bấm, toạ độ được gửi tới trang tương ứng.

**Lưu ý:** Công cụ chỉ nhận toạ độ, không tìm được theo địa chỉ hay tên địa điểm.

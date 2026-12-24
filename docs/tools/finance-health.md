# Tài chính & sức khoẻ

Các công cụ tính lương, vay, tiết kiệm, hoá đơn và chỉ số cơ thể. Kết quả để tham khảo; mọi con số bạn nhập được tính ngay trong trình duyệt.

## Lương gross ↔ net

`/calc/salary-vn` · 🔒 Chạy trên máy bạn

Đổi lương gross sang net và ngược lại, tách rõ bảo hiểm và thuế thu nhập cá nhân.

**Cách dùng**
1. Chọn **Gross → Net** hoặc **Net → Gross** và nhập mức lương tháng.
2. Nhập **Số người phụ thuộc**, chọn **Vùng (nơi làm việc)**.
3. Ở **Đóng bảo hiểm trên**, chọn **Toàn bộ lương** hoặc **Mức khác**.
4. Xem bảng chi tiết và **Doanh nghiệp phải chi**.

**Tuỳ chọn:** Khoản không chịu thuế; các mức quy định sửa được ở mục cuối trang.

**Lưu ý:** Thuế 5 bậc 5–35% theo Luật 109/2025/QH15; giảm trừ 15,5 triệu và 6,2 triệu mỗi người phụ thuộc theo Nghị quyết 110/2025/UBTVQH15. Người lao động đóng BHXH 8%, BHYT 1,5%, BHTN 1%. Lương cơ sở 2.530.000 đ (từ 01/7/2026), lương tối thiểu vùng theo Nghị định 293/2025/NĐ-CP. Áp dụng cho người cư trú có hợp đồng từ 3 tháng; chưa tính thưởng, làm thêm giờ.

## Tính lãi vay & trả góp

`/calc/loan` · 🔒 Chạy trên máy bạn

Tính tiền trả hằng tháng, tổng lãi và lịch trả nợ cho khoản vay mua nhà, mua xe, tiêu dùng.

**Cách dùng**
1. Nhập **Số tiền vay**, **Lãi suất** (%/năm) và **Thời hạn vay** theo năm hoặc tháng.
2. Chọn **Dư nợ giảm dần** (gốc chia đều, tháng đầu trả nhiều nhất) hoặc **Trả đều mỗi tháng**.
3. Xem **Lịch trả nợ**; bấm **Tải CSV (Excel)** để lưu.

**Tuỳ chọn:** **Loại tiền** (15 loại) chỉ đổi cách hiển thị, không quy đổi tỷ giá.

**Lưu ý:** Thời hạn tối đa 50 năm. Lãi tháng bằng lãi năm chia 12 và cố định suốt kỳ vay; ngân hàng có thể tính theo số ngày thực tế, thả nổi lãi suất hoặc thu thêm phí.

## Tính lãi kép & tiết kiệm

`/calc/compound-interest` · 🔒 Chạy trên máy bạn

Xem số tiền gửi ban đầu cộng tiền góp hằng tháng sẽ thành bao nhiêu sau nhiều năm khi lãi được nhập vào gốc.

**Cách dùng**
1. Nhập **Số tiền ban đầu**, **Góp thêm mỗi tháng** hoặc cả hai.
2. Nhập **Lãi suất** (%/năm) và **Số năm**.
3. Chọn chu kỳ ở **Nhập lãi vào gốc**: từ hằng năm đến hằng ngày, mặc định hằng tháng.
4. Xem số dư cuối cùng, biểu đồ và bảng **Từng năm**.

**Lưu ý:** Lãi suất được giữ nguyên suốt thời gian, tối đa 100 năm. Tiền góp thêm tính vào cuối mỗi tháng. Kết quả chưa trừ lạm phát và thuế.

## Tính BMI & calo

`/calc/bmi` · 🔒 Chạy trên máy bạn

Tính chỉ số khối cơ thể theo chuẩn WHO và chuẩn cho người châu Á, khoảng cân nặng bình thường và lượng calo cần mỗi ngày.

**Cách dùng**
1. Chọn **cm, kg** hoặc **ft, in, lb**, rồi nhập **Chiều cao** và **Cân nặng**.
2. Xem BMI và vị trí trên hai thang.
3. Để tính calo, nhập **Tuổi** (15–100), **Giới tính** và **Mức vận động**.

**Lưu ý:** Chuẩn châu Á coi BMI từ 23 là thừa cân, từ 25 là béo phì; WHO lấy mốc 25 và 30. BMR theo công thức Mifflin-St Jeor, có thể chênh 10% trở lên. Mức giảm cân được chặn dưới ở 1.500 kcal (nam) và 1.200 kcal (nữ). BMI chỉ để tham khảo cho người từ 18 tuổi, không dùng cho trẻ em, phụ nữ mang thai hay vận động viên; cần lời khuyên thì hỏi bác sĩ.

## Tính giá sau giảm giá

`/calc/discount` · 🔒 Chạy trên máy bạn

Tính giá phải trả sau khi giảm, kể cả giảm chồng nhiều lần, và phần thuế VAT.

**Cách dùng**
1. Nhập **Giá gốc** và phần trăm ở ô **Giảm**.
2. Bấm **Thêm một lần giảm nữa** nếu có mã giảm thêm (tối đa 5 lần).
3. Xem **Giá phải trả**, **Tiết kiệm được** và **Tổng mức giảm thực tế**.

**Tuỳ chọn:** Bật **Tính thuế VAT**, nhập **Thuế suất VAT** (mặc định 10%) và chọn **Giá chưa có VAT** để cộng thêm, hoặc **Giá đã gồm VAT** để tách phần thuế.

**Lưu ý:** Các lần giảm nối tiếp nhau: giảm 20% rồi giảm thêm 10% là giảm 28%, không phải 30%. Công cụ chỉ nhận giảm theo phần trăm, không nhận số tiền cố định.

## Tính tiền tip & chia hoá đơn

`/calc/tip` · 🔒 Chạy trên máy bạn

Cộng tiền tip theo phần trăm rồi chia đều hoá đơn cho cả nhóm.

**Cách dùng**
1. Nhập **Tổng hoá đơn** và chọn **Loại tiền**.
2. Chọn mức tip có sẵn (0–25%) hoặc nhập ở **Tip (tự nhập)**; mặc định 10%. Chỉ chia tiền thì chọn 0%.
3. Nhập **Số người** (tối đa 1.000) và xem **Mỗi người trả**.

**Tuỳ chọn:** **Làm tròn lên số tiền mỗi người**: tới hàng nghìn với VND, hàng chục với JPY và KRW, đơn vị với tiền khác. Phần cả nhóm trả dư được ghi rõ.

**Lưu ý:** Chỉ chia đều, không chia theo món từng người gọi.

## Đọc số thành chữ

`/calc/number-to-words` · 🔒 Chạy trên máy bạn

Viết số tiền hoặc số bất kỳ thành chữ tiếng Việt và tiếng Anh, để ghi hoá đơn, hợp đồng, phiếu thu.

**Cách dùng**
1. Nhập số vào ô **Số cần đọc**; dòng **Hiểu là** cho biết công cụ đọc số của bạn ra sao.
2. Chọn **Đơn vị tiền**: **Không có**, **đồng** hoặc **đồng chẵn**.
3. Bấm **Chép** ở bản tiếng Việt hoặc tiếng Anh.

**Tuỳ chọn:** Cách đọc theo vùng miền: linh/lẻ, nghìn/ngàn, lăm/nhăm, bốn/tư.

**Lưu ý:** Dấu chấm kèm đúng 3 chữ số là hàng nghìn (`1.500` là một nghìn năm trăm), một dấu phẩy là phần thập phân (`3,5`). Viết `1,234.5` cũng được, nhưng `1,500` đứng riêng được hiểu là 1,5. Tối đa 33 chữ số phần nguyên và 20 chữ số thập phân.

## Tính tiền điện

`/calc/electricity-bill` · 🔒 Chạy trên máy bạn

Tính hoá đơn điện sinh hoạt theo giá bậc thang của EVN, có chi tiết từng bậc và thuế GTGT.

**Cách dùng**
1. Chọn **Biểu giá**; mặc định là biểu 5 bậc hiện hành.
2. Chọn **Nhập số kWh**, hoặc **Nhập chỉ số công tơ** với **Chỉ số cũ** và **Chỉ số mới**.
3. Nhập **Số hộ dùng chung công tơ** (1–100) và chọn **Thuế GTGT** 8% hoặc 10%.

**Lưu ý:** Biểu hiện hành theo QĐ 2892/QĐ-BCT, từ 01/11/2026, giá 1.901–3.844 đ/kWh chưa thuế. Biểu cũ 6 bậc theo QĐ 1279/QĐ-BCT, áp dụng 10/5/2025–31/10/2026. Thuế chọn sẵn theo ngày: 8% đến hết 31/12/2026 (Nghị quyết 204/2025/QH15), sau đó 10%; nếu có gia hạn thì tự chọn lại 8%. Tháng có đổi giá thì hoá đơn thật có thể lệch vì EVN chia theo số ngày. Không dùng cho điện kinh doanh, sản xuất.

## Tính tiền nước

`/calc/water-bill` · 🔒 Chạy trên máy bạn

Tính hoá đơn nước sinh hoạt ở Hà Nội và TP.HCM theo bậc thang, gồm thuế và phí nước thải.

**Cách dùng**
1. Chọn **Hà Nội** hoặc **TP. Hồ Chí Minh**, nhập **Lượng nước dùng trong tháng**.
2. Hà Nội: nhập **Số hộ dùng chung đồng hồ**. TP.HCM: nhập **Số người đăng ký định mức** (chưa đăng ký thì nhập 0).
3. Xem tổng tiền và từng bậc.

**Tuỳ chọn:** Hà Nội có giá ưu đãi cho hộ nghèo, cận nghèo, gia đình chính sách ở 10 m³ đầu. TP.HCM chọn thuế 8% hoặc 10% trên dịch vụ thoát nước (chọn sẵn 8% đến hết 31/12/2026, sau đó 10%).

**Lưu ý:** Hà Nội theo QĐ 3541/QĐ-UBND: 8.500–27.000 đ/m³, phí nước thải 10%. TP.HCM theo QĐ 25/2019/QĐ-UBND: 6.700–14.400 đ/m³, dịch vụ thoát nước 30%. Giá chưa gồm thuế GTGT 5%. Giá thật có thể khác theo khu vực và công ty cấp nước.

## Chia tiền nhóm

`/calc/split-expenses` · 🔒 Chạy trên máy bạn

Tính ai cần chuyển cho ai sau chuyến đi hoặc bữa ăn mà nhiều người trả trước các khoản khác nhau.

**Cách dùng**
1. Nhập tên ở **Thành viên**, mỗi dòng một tên.
2. Với mỗi khoản, nhập **Số tiền** và chọn **Người trả**. Bấm vào tên ở **Chia cho** để bỏ người không tham gia khoản đó.
3. Bấm **Thêm khoản chi** cho các khoản tiếp theo.
4. Xem **Ai chuyển cho ai**, bấm **Chép kết quả** để gửi vào nhóm.

**Lưu ý:** Mỗi khoản chia đều cho những người được chọn; phần lẻ không chia hết tính cho người đứng đầu danh sách. Số lượt chuyển luôn ít hơn số người. Khoản thiếu số tiền hoặc người trả không được tính. Danh sách chỉ lưu trên trình duyệt này, không có link chia sẻ.

## So sánh giá theo đơn vị

`/calc/unit-price` · 🔒 Chạy trên máy bạn

Xem gói to hay gói nhỏ rẻ hơn bằng cách quy về giá mỗi kg, lít hoặc cái.

**Cách dùng**
1. Chọn **Khối lượng**, **Thể tích** hoặc **Số cái**.
2. Nhập **Giá tiền** và **Lượng** của từng sản phẩm, chọn g/kg hoặc ml/l.
3. Xem sản phẩm **Rẻ nhất** và các sản phẩm khác đắt hơn bao nhiêu phần trăm.

**Lưu ý:** Hàng bán theo lốc hoặc combo thì nhập tổng lượng của cả lốc. Đổi loại so sánh sẽ đặt lại đơn vị của mọi dòng.

## Tính tiền xăng xe

`/calc/fuel-cost` · 🔒 Chạy trên máy bạn

Tính chi phí xăng dầu hoặc sạc điện cho một chuyến đi và chia đều cho cả nhóm.

**Cách dùng**
1. Chọn **Xe xăng, dầu** hoặc **Xe điện**.
2. Nhập **Quãng đường**, **Mức tiêu thụ** (trên 100 km) và giá mỗi lít hoặc mỗi kWh.
3. Nếu cần, nhập **Phí khác**, **Số người**, bật **Đi và về**.

**Lưu ý:** Công cụ không tự lấy giá xăng, bạn nhập giá hiện hành. **Đi và về** chỉ nhân đôi quãng đường, không nhân đôi **Phí khác**. **Chi phí mỗi km** đã gồm phí khác.

## Tính giá bán & lợi nhuận

`/calc/profit-margin` · 🔒 Chạy trên máy bạn

Dành cho người bán hàng: tính lãi thật sau phí sàn, hoặc tìm giá bán để đạt mức lãi mong muốn.

**Cách dùng**
1. Chọn **Biết giá bán, tính lãi** hoặc **Biết mức lãi, tính giá bán**.
2. Nhập **Giá vốn**, rồi **Giá bán** hoặc **Mức lãi mong muốn (trên giá bán)**.
3. Nhập phí theo phần trăm giá bán và phí cố định mỗi đơn, nếu có.
4. Xem lợi nhuận, margin, markup và **Giá hoà vốn**.

**Lưu ý:** Margin tính trên giá bán, markup tính trên giá vốn, nên cùng một món hàng cho hai con số khác nhau. Kết quả chưa tính thuế. Công cụ không có sẵn biểu phí của sàn nào, hãy nhập theo nơi bạn bán.

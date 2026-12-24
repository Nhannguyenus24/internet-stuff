# Âm thanh & Video

Các công cụ đổi định dạng, nén, cắt, ghép, quay và ghi âm. File được xử lý trên máy bạn; phần lớn dùng ffmpeg chạy trong trình duyệt, tải khoảng 32 MB từ chính trang này ở lần đầu, chậm hơn phần mềm cài sẵn và có thể hết bộ nhớ với file vài trăm MB trở lên.

## Đổi định dạng âm thanh

`/media/audio-convert` · 🔒 Chạy trên máy bạn

Chuyển nhiều file nhạc, ghi âm sang MP3, M4A, OGG, Opus, WAV hoặc FLAC. Thả video vào cũng được, công cụ chỉ lấy phần tiếng.

**Cách dùng**
1. Thả file vào khung **Kéo thả file âm thanh vào đây**.
2. Chọn định dạng ở **Đổi sang** và chọn bitrate.
3. Bấm **Đổi sang …**, rồi **Tải về** hoặc **Tải tất cả**.

**Tuỳ chọn:** bitrate 64, 96, 128, 192, 256 hoặc 320 kbps, mặc định 192. WAV và FLAC không có bitrate vì không nén mất dữ liệu.

**Lưu ý:** các file chạy lần lượt từng file một. Chuyển từ file đã nén như MP3 sang WAV hay FLAC chỉ làm file lớn hơn, không hay hơn. Đổi thiết lập sau khi xong thì bấm **Đổi lại với thiết lập hiện tại**.

## Video sang GIF

`/media/video-to-gif` · 🔒 Chạy trên máy bạn

Cắt một đoạn video thành ảnh GIF động lặp vô hạn, dùng bảng màu dựng riêng cho đoạn đó.

**Cách dùng**
1. Thả video vào khung **Kéo thả video vào đây**.
2. Nhập **Bắt đầu từ** (dạng 1:23.5 hoặc số giây) và **Độ dài (giây)**.
3. Chọn số khung hình và chiều rộng.
4. Bấm **Tạo GIF**, rồi **Tải về**.

**Tuỳ chọn:** 8, 10, 15, 20 hoặc 25 khung hình mỗi giây (mặc định 15); rộng 240, 320, 480, 640 px hoặc **Gốc** (mặc định 480).

**Lưu ý:** độ dài mặc định là 5 giây. Khi vượt khoảng 300 khung hình, trang cảnh báo GIF sẽ rất nặng; hãy giảm độ dài, số khung hình hoặc chiều rộng. GIF không có tiếng.

## Tách âm thanh khỏi video

`/media/extract-audio` · 🔒 Chạy trên máy bạn

Lấy riêng phần tiếng của một video thành file âm thanh.

**Cách dùng**
1. Thả video vào khung **Kéo thả video vào đây**.
2. Chọn kiểu ở **Lưu thành**.
3. Bấm **Tách âm thanh**, nghe thử rồi **Tải về**.

**Tuỳ chọn:** **Giữ nguyên gốc** (mặc định) sao chép thẳng luồng tiếng, nhanh nhất và không giảm chất lượng; **MP3** và **M4A (AAC)** mã hoá lại với bitrate 64–320 kbps, mặc định 192; **WAV** không nén, hợp để chỉnh sửa tiếp.

**Lưu ý:** với **Giữ nguyên gốc**, đuôi file tuỳ theo video, thường là M4A. Nếu kiểu mã hoá gốc không sao chép thẳng được, công cụ tự chuyển sang AAC 192 kbps và ghi rõ ở kết quả. Video không có tiếng sẽ báo lỗi. Chỉ lấy luồng âm thanh đầu tiên.

## Cắt âm thanh / video

`/media/trim` · 🔒 Chạy trên máy bạn

Giữ lại một đoạn của file nhạc hoặc video, bỏ phần đầu và phần cuối.

**Cách dùng**
1. Thả file vào khung **Kéo thả video hoặc file âm thanh vào đây**.
2. Nhập **Điểm đầu** và **Điểm cuối**, hoặc phát file rồi bấm **Đặt điểm đầu từ vị trí đang phát** / **Đặt điểm cuối từ vị trí đang phát**.
3. Chọn **Nhanh** hoặc **Chính xác**, rồi bấm **Cắt**.

**Tuỳ chọn:** **Nhanh** (mặc định) sao chép dữ liệu, không giảm chất lượng; **Chính xác** mã hoá lại để cắt đúng từng khung hình, chậm hơn nhiều.

**Lưu ý:** ở chế độ **Nhanh**, điểm đầu của video có thể lệch vài giây tới khung hình khoá gần nhất. Chế độ **Chính xác** luôn xuất video thành MP4. Bỏ trống **Điểm cuối** để cắt đến hết file. Mỗi lần chỉ giữ được một đoạn liền.

## Đổi độ phân giải video

`/media/resize` · 🔒 Chạy trên máy bạn

Đưa video về 1080p, 720p, 480p, 360p hoặc kích thước tuỳ ý, xuất MP4 (H.264).

**Cách dùng**
1. Thả video vào khung **Kéo thả video vào đây**.
2. Chọn độ phân giải (mặc định 720p) hoặc **Tuỳ chỉnh** rồi nhập số pixel.
3. Chỉnh **Chất lượng (CRF)** nếu cần.
4. Bấm **Đổi độ phân giải**, rồi **Tải về**.

**Tuỳ chọn:** CRF 18–32, mặc định 23, số càng nhỏ càng nét và file càng lớn; khi tuỳ chỉnh, tắt **Giữ tỉ lệ khung hình** để tự nhập cả chiều cao.

**Lưu ý:** các mức 1080p, 720p… tính theo chiều cao, nên video dọc sẽ khá hẹp; hãy dùng **Tuỳ chỉnh** để đặt chiều rộng. Mỗi cạnh từ 16 đến 7680 px, số lẻ được làm tròn thành số chẵn. Phóng to không làm hình nét hơn.

## Tạo thumbnail từ video

`/media/thumbnails` · 🔒 Chạy trên máy bạn

Chụp các khung hình của video thành ảnh JPG hoặc PNG, ví dụ để làm ảnh bìa.

**Cách dùng**
1. Thả video vào khung **Kéo thả video vào đây**.
2. Chọn **Rải đều** rồi kéo **Số ảnh**, hoặc chọn **Theo mốc thời gian** rồi nhập **Các mốc thời gian**, ví dụ `0:05, 1:30, 95.5`.
3. Bấm **Tạo thumbnail**.
4. Bấm **Tải** từng ảnh hoặc **Tải tất cả (.zip)**.

**Tuỳ chọn:** 1–24 ảnh khi rải đều (mặc định 6); tối đa 60 mốc thời gian; JPG hoặc PNG; chiều rộng gốc, 1280, 640 hoặc 320 px.

**Lưu ý:** mốc nằm ngoài độ dài video sẽ không có ảnh và trang báo số mốc bị thiếu. Nếu không đọc được độ dài video, hãy dùng mốc thời gian cụ thể.

## Nén video

`/media/compress` · 🔒 Chạy trên máy bạn

Giảm dung lượng video để gửi qua Zalo, email, Messenger, xuất MP4 (H.264).

**Cách dùng**
1. Thả video vào khung **Kéo thả video vào đây**.
2. Ở **Cách nén**, chọn **Theo chất lượng** rồi chọn mức, hoặc **Theo dung lượng** rồi nhập **Dung lượng mong muốn**.
3. Bấm **Nén video**, rồi **Tải về**.

**Tuỳ chọn:** mức **Nét (nén nhẹ)**, **Cân bằng** (mặc định) hoặc **Nhỏ nhất**; thu nhỏ khung hình về 1080p, 720p, 480p; **Bỏ âm thanh**.

**Lưu ý:** dung lượng đích phải nhỏ hơn file gốc và kết quả có thể lệch vài phần trăm; đích quá nhỏ so với độ dài video sẽ báo lỗi kèm mức tối thiểu. File trên 500 MB có cảnh báo vì dễ hết bộ nhớ. Video đã nén tốt có thể không nhỏ hơn.

## Quay màn hình

`/media/screen-recorder` · 🔒 Chạy trên máy bạn

Quay màn hình, một cửa sổ hoặc một thẻ trình duyệt, kèm tiếng, micro và hình webcam ở góc.

**Cách dùng**
1. Bật **Âm thanh hệ thống / thẻ**, **Micro**, **Webcam ở góc** nếu cần.
2. Bấm **Bắt đầu quay** và chọn nguồn trong hộp thoại của trình duyệt.
3. Bấm **Dừng và lưu** để kết thúc.
4. Bấm **Tải về …**, hoặc **Đổi sang MP4** nếu bản quay là WebM.

**Tuỳ chọn:** vị trí và cỡ webcam; đếm ngược 0, 3, 5, 10 giây; 15, 30 hoặc 60 fps; chất lượng thấp, vừa, cao (khoảng 11, 30, 60 MB mỗi phút).

**Lưu ý:** cần trình duyệt trên máy tính, điện thoại chưa hỗ trợ. Muốn có tiếng phải tích chia sẻ âm thanh trong hộp thoại; trên macOS chỉ thu được tiếng của một thẻ. Rời trang là mất bản quay chưa tải, và bản mới thay bản cũ.

## Ghi âm

`/media/voice-recorder` · 🔒 Chạy trên máy bạn

Ghi giọng nói bằng micro, tạm dừng được, ghi nhiều bản rồi nghe lại và tải về.

**Cách dùng**
1. Chọn **Micro** và các tuỳ chọn xử lý tiếng.
2. Bấm **Ghi âm** và cho phép trình duyệt dùng micro.
3. Bấm **Tạm dừng** / **Ghi tiếp** khi cần, rồi **Dừng**.
4. Trong **Các bản ghi**, sửa tên nếu muốn và bấm nút định dạng để tải.

**Tuỳ chọn:** **Lọc tiếng ồn** và **Tự chỉnh âm lượng** (bật sẵn), **Khử tiếng vọng** (tắt sẵn). Tải định dạng gốc của trình duyệt (WebM, OGG hoặc M4A), MP3 160 kbps hoặc WAV.

**Lưu ý:** bản ghi chỉ nằm trong thẻ đang mở; đóng thẻ hoặc tải lại trang là mất. Xuất MP3 lần đầu phải nạp bộ xử lý khoảng 32 MB, các định dạng khác thì không.

## Ghép video

`/media/merge` · 🔒 Chạy trên máy bạn

Nối từ hai đoạn video trở lên thành một file theo thứ tự bạn sắp xếp.

**Cách dùng**
1. Thả các file vào khung **Kéo thả các video vào đây**, thêm nhiều lần cũng được.
2. Kéo từng dòng hoặc bấm mũi tên **Đưa lên** / **Đưa xuống** để xếp thứ tự.
3. Chọn **Cách ghép**, rồi bấm **Ghép … video**.

**Tuỳ chọn:** **Tự động** (mặc định) ghép nhanh nếu các clip giống nhau, không thì mã hoá lại; **Nhanh** chỉ nối thẳng; **Mã hoá lại** luôn xuất MP4. Khung hình khi mã hoá lại: **Theo clip đầu tiên**, 1080p, 720p hoặc 480p.

**Lưu ý:** ghép nhanh đòi hỏi cùng kiểu mã hoá, kích thước, fps và âm thanh, đổi lại không giảm chất lượng. Khi mã hoá lại, clip khác tỉ lệ có thêm viền đen, clip không tiếng được chèn khoảng lặng. Không có hiệu ứng chuyển cảnh.

## Đổi tốc độ, xoay, tắt tiếng video

`/media/speed` · 🔒 Chạy trên máy bạn

Tua nhanh hoặc làm chậm video, xoay, lật gương, bỏ tiếng trong một lần xuất.

**Cách dùng**
1. Thả video vào khung **Kéo thả video vào đây**.
2. Kéo thanh **Tốc độ**, dùng **Xoay trái**, **Xoay phải**, **Lật ngang**, **Lật dọc**, hoặc bật **Bỏ âm thanh**.
3. Xem thử trên trình phát, rồi bấm **Xuất video**.

**Tuỳ chọn:** các nấc 0,25× – 0,5× – 0,75× – 1× – 1,25× – 1,5× – 2× – 3× – 4×. Tiếng được co giãn theo nhưng giữ cao độ.

**Lưu ý:** nếu chỉ bỏ tiếng, hình được giữ nguyên và xong rất nhanh; các thay đổi khác phải mã hoá lại ra MP4. Làm chậm không tạo thêm khung hình nên chuyển động giật hơn. Nếu vừa xoay 90° vừa lật, hãy kiểm tra lại video xuất ra vì hướng lật có thể khác bản xem trước.

## Gắn phụ đề vào video

`/media/burn-subtitles` · 🔒 Chạy trên máy bạn

In cứng phụ đề lên hình để xem được trên mọi trình phát và mạng xã hội. Chữ tiếng Việt có dấu hiển thị đúng.

**Cách dùng**
1. Thả video vào khung **Kéo thả video vào đây**.
2. Thả file SRT, VTT, ASS hoặc SSA vào khung **Kéo thả file phụ đề vào đây**.
3. Chỉnh kiểu chữ, tua video để xem trước.
4. Bấm **Gắn phụ đề**, rồi **Tải về** file MP4.

**Tuỳ chọn:** phông, **Màu chữ**, **Màu viền**, cỡ chữ, độ dày viền; vị trí **Dưới**, **Giữa**, **Trên** và khoảng cách mép; **Chữ đậm**, **Nền tối sau chữ**; **Kiểu mặc định** để đặt lại.

**Lưu ý:** phụ đề đã in thì không tắt được. Định dạng riêng của ASS (màu, vị trí từng câu, hiệu ứng) không được giữ. Phụ đề lệch giờ thì chỉnh trước bằng "Đổi & chỉnh phụ đề SRT/VTT".

## Đổi & chỉnh phụ đề SRT/VTT

`/media/subtitle-convert` · 🔒 Chạy trên máy bạn

Chuyển phụ đề giữa SRT, WebVTT và ASS, dời thời gian hoặc sửa phụ đề lệch dần do khác fps.

**Cách dùng**
1. Dán nội dung vào ô **Phụ đề gốc** hoặc bấm **Mở file**.
2. Chọn **Định dạng xuất**.
3. Nhập **Dời thời gian (mili-giây)** hoặc chọn **Co giãn theo khung hình/giây**.
4. Xem bảng **Xem trước**, rồi chép hoặc **Tải về**.

**Tuỳ chọn:** nhận cả dạng `2.5s`, `0:01.5`; số dương là hiện muộn hơn; hệ số co giãn tự nhập; **Sắp xếp theo thời gian, bỏ câu rỗng** (bật sẵn); **Bỏ thẻ định dạng**; đổi bảng mã khi file không phải UTF-8.

**Lưu ý:** câu rơi hẳn về trước 0:00 sau khi dời sẽ bị bỏ. SRT luôn được đánh số lại. Màu, vị trí và hiệu ứng của ASS không được giữ. Bảng xem trước chỉ hiện 300 câu đầu, file tải về có đủ.

# Web & mạng

Các công cụ tra cứu và kiểm tra tên miền, website, email, địa chỉ IP, cùng vài công cụ nhỏ cho lập trình viên và quản trị máy chủ. Một số công cụ cần API đi kèm app, chỉ có khi chạy `npm run dev` hoặc `npm run preview` và mở qua `localhost`; mục **Lưu ý** của từng công cụ ghi rõ điều này.

## DNS Lookup

`/network/dns` · 🌐 Có kết nối ra ngoài: gửi tên miền hoặc IP bạn nhập tới Cloudflare hoặc Google (DNS-over-HTTPS), tuỳ resolver bạn chọn

Tra bản ghi DNS của tên miền: A, AAAA, CNAME, MX, TXT, NS, SOA, CAA. Dùng khi kiểm tra cấu hình tên miền, email hoặc bản ghi xác minh.

**Cách dùng**
1. Nhập vào ô **Tên miền hoặc IP**.
2. Bấm các nhãn loại bản ghi để bật hoặc tắt.
3. Bấm **Tra cứu**, xem giá trị và TTL trong bảng.

**Tuỳ chọn:** ô **Resolver** chọn Cloudflare (mặc định) hoặc Google. SOA và CAA chưa bật sẵn.

**Lưu ý:** Nhập IP thì công cụ chỉ tra ngược (PTR), bỏ qua các loại bản ghi đã chọn. TTL là thời gian còn lại trong bộ nhớ đệm của resolver, không hẳn là giá trị bạn đặt ở nhà cung cấp DNS.

## WHOIS Lookup

`/network/whois` · 🌐 Có kết nối ra ngoài: tải danh mục máy chủ từ IANA (data.iana.org), rồi gửi tên miền tới máy chủ RDAP/WHOIS quản lý đuôi tên miền đó

Xem nhà đăng ký, ngày đăng ký, ngày hết hạn, trạng thái, nameserver và DNSSEC của tên miền. Dùng để biết tên miền sắp hết hạn chưa hoặc đang ở nhà đăng ký nào.

**Cách dùng**
1. Nhập vào ô **Tên miền**.
2. Bấm **Tra cứu**.
3. Xem số ngày còn lại và phần đăng ký; mở **Dữ liệu RDAP gốc (JSON)** nếu cần toàn bộ dữ liệu.

**Lưu ý:** Trên bản web công khai chỉ tra được qua RDAP gọi thẳng từ trình duyệt, nên đuôi không có RDAP hoặc chặn gọi từ trình duyệt sẽ không ra kết quả. Tra WHOIS kiểu cũ (cổng 43) cần chạy app bằng `npm run dev` hoặc `npm run preview`. Một số đuôi quốc gia như `.vn` không mở dữ liệu công khai. Thông tin chủ sở hữu thường bị ẩn.

## SSL Checker

`/network/ssl` · 🌐 Có kết nối ra ngoài: máy bạn, qua API đi kèm app, mở kết nối TLS thẳng tới máy chủ cần kiểm tra

Kiểm tra chứng chỉ SSL/TLS: còn bao nhiêu ngày, cấp cho tên miền nào, chuỗi chứng chỉ có được tin cậy không, giao thức và bộ mã hoá.

**Cách dùng**
1. Nhập vào ô **Tên miền**, chọn **Cổng** nếu khác 443.
2. Bấm **Kiểm tra**.
3. Đọc kết luận ở trên cùng, rồi xem **Chứng chỉ**, **Kết nối** và **Chuỗi chứng chỉ**.

**Tuỳ chọn:** cổng 443 (mặc định), 8443, 465, 993, 995 hoặc 853.

**Lưu ý:** Không dùng được trên bản web công khai; cần chạy app bằng `npm run dev` hoặc `npm run preview` và mở qua `localhost`. Địa chỉ mạng nội bộ bị từ chối. Chứng chỉ còn hợp lệ nhưng dưới 15 ngày vẫn hiện khung đỏ để nhắc gia hạn.

## HTTP Header Checker

`/network/headers` · 🌐 Có kết nối ra ngoài: máy bạn, qua API đi kèm app, gửi yêu cầu HEAD hoặc GET thẳng tới URL bạn nhập

Xem mã trạng thái và toàn bộ response header của một URL, kèm danh sách header bảo mật có hoặc thiếu (HSTS, CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy).

**Cách dùng**
1. Nhập vào ô **URL**; thiếu giao thức thì công cụ tự thêm `https://`.
2. Bấm **Kiểm tra**.
3. Xem **Response headers** và **Header bảo mật**; bấm **Chép tất cả** để lấy danh sách header.

**Lưu ý:** Không dùng được trên bản web công khai; cần chạy app bằng `npm run dev` hoặc `npm run preview` và mở qua `localhost`. Chỉ nhận cổng 80 và 443, không nhận địa chỉ nội bộ hay URL có tên đăng nhập. Công cụ không tự đi theo chuyển hướng; hãy dùng Redirect Checker để xem cả chuỗi. HSTS chỉ được xét với URL https.

## IP Lookup

`/network/ip` · 🌐 Có kết nối ra ngoài: gửi IP cần tra tới ipwho.is và Cloudflare DNS; nếu nhập tên miền, tên đó gửi tới Cloudflare DNS

Tra vị trí ước lượng, nhà mạng, ASN, múi giờ và tên miền ngược (PTR) của một IP hoặc tên miền.

**Cách dùng**
1. Nhập vào ô **Địa chỉ IP hoặc tên miền** rồi bấm **Tra cứu**.
2. Hoặc bấm **Xem IP của tôi** để xem IP công khai bạn đang dùng.

**Lưu ý:** Vị trí theo IP chỉ là ước lượng ở mức thành phố hoặc nhà mạng, không phải địa chỉ thật. IP nội bộ như `192.168.x.x` không được gửi đi và cũng không có vị trí để tra. Tên miền có nhiều IP thì công cụ tra IP đầu tiên, các IP còn lại chỉ được liệt kê. Khi bấm **Xem IP của tôi**, ipwho.is sẽ thấy IP công khai của bạn.

## DNS Propagation Checker

`/network/dns-propagation` · 🌐 Có kết nối ra ngoài: gửi tên miền tới Cloudflare, Google và AliDNS; khi chạy app trên máy, gửi thêm tới 8 resolver công cộng khác

Hỏi cùng một bản ghi trên nhiều resolver để xem thay đổi DNS đã cập nhật tới đâu. Dùng sau khi đổi máy chủ hoặc sửa bản ghi.

**Cách dùng**
1. Nhập **Tên miền** và chọn **Loại bản ghi** (mặc định A).
2. Nếu biết giá trị mới, điền **Giá trị mong đợi (tuỳ chọn)**.
3. Bấm **Kiểm tra** và so các dòng trong bảng.

**Lưu ý:**
- Bản web công khai chỉ hỏi được 3 resolver. Chạy app bằng `npm run dev` hoặc `npm run preview` qua `localhost` để hỏi thêm Quad9, OpenDNS, AdGuard…
- Để trống giá trị mong đợi thì công cụ so với kết quả của đa số. Tên miền dùng CDN có thể trả IP khác nhau mà không phải lỗi.
- Truy vấn xuất phát từ mạng của bạn, không phải từ nhiều quốc gia.

## URL Parser

`/network/url-parser` · 🔒 Chạy trên máy bạn

Tách URL thành giao thức, tên máy chủ, cổng, đường dẫn, tham số truy vấn và hash. Dùng khi cần đọc hoặc sửa một URL dài nhiều tham số.

**Cách dùng**
1. Dán địa chỉ vào ô **URL** (ô có sẵn một URL mẫu).
2. Xem **Các thành phần** và **Tham số truy vấn**; giá trị tham số đã được giải mã.
3. Sửa, **Thêm** hoặc xoá tham số; URL ở trên đổi theo.
4. Bấm **Chép** ở khung **URL chuẩn hoá**.

**Lưu ý:** URL thiếu giao thức được hiểu là `https://`. Sửa một tham số sẽ mã hoá lại cả chuỗi truy vấn, ví dụ dấu cách thành `+`. Mật khẩu trong URL chỉ được che ở bảng thành phần, vẫn hiện trong ô nhập và URL chuẩn hoá. Khoá lặp lại được cảnh báo vì mỗi máy chủ xử lý một kiểu.

## Redirect Checker

`/network/redirects` · 🌐 Có kết nối ra ngoài: máy bạn, qua API đi kèm app, gọi thẳng tới từng URL trong chuỗi chuyển hướng

Theo dõi từng bước chuyển hướng của một URL: mã trạng thái, địa chỉ, IP và thời gian mỗi chặng. Dùng để kiểm tra việc chuyển từ HTTP sang HTTPS, link rút gọn hoặc vòng lặp chuyển hướng.

**Cách dùng**
1. Nhập vào ô **URL**.
2. Bấm **Kiểm tra**.
3. Đọc tóm tắt, rồi xem từng chặng trong **Chuỗi chuyển hướng**.

**Lưu ý:** Không dùng được trên bản web công khai; cần chạy app bằng `npm run dev` hoặc `npm run preview` và mở qua `localhost`. URL thiếu giao thức được hiểu là `http://`, để kiểm tra được cả bước nâng lên HTTPS. Công cụ dừng sau 10 chặng, chỉ đi qua cổng 80 và 443, và không thấy chuyển hướng bằng JavaScript hay thẻ meta vì không đọc nội dung trang.

## CIDR Calculator

`/network/cidr` · 🔒 Chạy trên máy bạn

Tính địa chỉ mạng, broadcast, dải host, mặt nạ và số host của một subnet IPv4 hoặc IPv6; kiểm tra một IP có thuộc dải không và chia thành subnet con.

**Cách dùng**
1. Nhập vào ô **Dải CIDR**, ví dụ `192.168.1.0/24`, `172.16.5.9 255.255.240.0` hoặc một IP đơn lẻ.
2. Xem kết quả bên dưới.
3. Nhập **Địa chỉ IP** ở khung **IP có thuộc dải này không?** nếu cần kiểm tra.
4. Kéo thanh ở **Chia thành subnet con** để chọn tiền tố mới; nút **Chia đôi** đưa về mặc định.

**Lưu ý:** Bảng subnet con chỉ hiện 256 dải đầu, và thanh kéo chia nhỏ thêm tối đa 16 bit. Với IPv4 `/31` và `/32`, mọi địa chỉ đều được tính là dùng được. IP đơn lẻ được coi là `/32` hoặc `/128`.

## Cron Expression Generator

`/network/cron` · 🔒 Chạy trên máy bạn

Tạo hoặc đọc biểu thức cron, có giải thích bằng lời và 8 lần chạy sắp tới. Dùng khi đặt lịch cho crontab hoặc tác vụ tự động.

**Cách dùng**
1. Gõ vào ô **Biểu thức cron**, hoặc bấm một mẫu như **Mỗi 5 phút**.
2. Chỉnh từng trường trong **Trình dựng**: mọi giá trị, **Cách đều**, **Giá trị cụ thể** hoặc **Trong khoảng**.
3. Đối chiếu lời giải thích và **Các lần chạy tiếp theo**, rồi chép biểu thức.

**Tuỳ chọn:** **Múi giờ** mặc định theo máy bạn, hãy đổi sang múi giờ của máy chủ nếu khác. Nhận cả cách viết tắt như `@daily`, `@hourly`.

**Lưu ý:** Biểu thức 6 trường (có giây) vẫn được giải thích nhưng không chỉnh được bằng trình dựng. Khi cả ngày trong tháng và thứ trong tuần đều khác `*`, cron chạy khi một trong hai khớp.

## Đo tốc độ mạng

`/network/speed-test` · 🌐 Có kết nối ra ngoài: trao đổi dữ liệu thử với máy chủ đo tốc độ của Cloudflare (speed.cloudflare.com), không kèm nội dung nào của bạn

Đo tốc độ tải xuống, tải lên, ping và jitter của kết nối Internet, mất khoảng 25 giây.

**Cách dùng**
1. Bấm **Bắt đầu đo** và chờ đủ ba phần: độ trễ, tải xuống, tải lên.
2. Xem **Kết quả**, bấm **Chép kết quả** nếu cần gửi cho nhà mạng.
3. Bấm **Đo lại** để so sánh; **Các lần đo gần đây** giữ 10 lần đo.

**Lưu ý:** Mạng nhanh có thể tốn vài trăm MB mỗi lần đo; phần tải xuống dừng ở khoảng 300 MB, tải lên ở khoảng 120 MB. Cẩn thận khi dùng 4G/5G. VPN hoặc trình chặn quảng cáo có thể làm sai kết quả hay chặn bài đo. Lịch sử chỉ lưu trên trình duyệt này; lần đo bị dừng giữa chừng không được lưu.

## Phân tích User-Agent

`/network/user-agent` · 🔒 Chạy trên máy bạn

Đọc chuỗi User-Agent để biết trình duyệt, engine, hệ điều hành, loại thiết bị và CPU; nhận ra bot và bot AI. Dùng khi đọc log máy chủ hoặc tìm lỗi theo trình duyệt.

**Cách dùng**
1. Mở trang là thấy kết quả của chính trình duyệt bạn đang dùng.
2. Muốn đọc chuỗi khác, dán vào ô **User-Agent** hoặc chọn trong **Mẫu**.
3. Bấm **UA của tôi** để quay lại chuỗi của mình.

**Lưu ý:** Client Hints chỉ có với chính trình duyệt đang mở trang, và Safari, Firefox thường không hỗ trợ. Chuỗi User-Agent có thể bị giả hoặc bị rút gọn: Chrome và Edge luôn ghi Windows NT 10.0 kể cả trên Windows 11, nên chuỗi dán từ nơi khác có thể cho phiên bản hệ điều hành không đúng.

## Tính quyền chmod

`/network/chmod` · 🔒 Chạy trên máy bạn

Đổi quyền file Unix giữa ô tick, số bát phân (755) và ký hiệu (`rwxr-xr-x`), rồi tạo sẵn lệnh `chmod` để chép. Có cả setuid, setgid và sticky.

**Cách dùng**
1. Bấm một mẫu như `644`, tick ở bảng **Quyền**, hoặc gõ vào **Số bát phân** hay **Ký hiệu (như ls -l)**.
2. Đọc phần **Ý nghĩa** để kiểm tra ai được làm gì.
3. Điền **Tên file / thư mục**, chọn **Tệp** hoặc **Thư mục**, rồi chép lệnh ở **Lệnh chmod**.

**Tuỳ chọn:** **Áp biểu thức chmod** nhận dạng `u+x,go-w` và áp lên quyền hiện tại khi bấm **Áp dụng**. Công tắc **Áp cho cả thư mục con (-R)** thêm `-R` và một lệnh `find` chỉ áp cho file hoặc chỉ cho thư mục.

**Lưu ý:** Công cụ chỉ tạo lệnh, không đổi quyền file nào trên máy bạn. Quyền cho phép mọi người ghi (như 777) sẽ hiện cảnh báo.

## Tra cứu mã trạng thái HTTP

`/network/http-status` · 🔒 Chạy trên máy bạn

Tra ý nghĩa của mã trạng thái HTTP từ 1xx đến 5xx, kèm giải thích tiếng Việt và nguyên nhân thường gặp. Dùng khi gặp lỗi như 403, 502 hoặc khi viết API.

**Cách dùng**
1. Gõ vào ô tìm: mã (`404`), tên (`Not Found`), cả nhóm (`4xx`) hoặc từ trong mô tả (`đăng nhập`).
2. Bấm các nhãn nhóm bên dưới để lọc, **Tất cả** để bỏ lọc.
3. Bấm nút chép cạnh mã để lấy dạng `404 Not Found`.

**Lưu ý:** Tìm không cần gõ dấu. Ngoài các mã chuẩn còn có một số mã của nginx (444, 499) và Cloudflare (520–526), được gắn nhãn **Không chuẩn**. Gõ số chưa đủ thì ra mọi mã bắt đầu bằng số đó.

## Tra cứu MIME type

`/network/mime-types` · 🔒 Chạy trên máy bạn

Tìm MIME type (Content-Type) theo đuôi file và ngược lại. Dùng khi cấu hình máy chủ web, viết API tải file hoặc đặt thuộc tính `accept`.

**Cách dùng**
1. Gõ vào ô tìm: đuôi file (`.png`), tên file (`bao-cao.docx`) hoặc MIME type (`application/json`, `image/*`).
2. Lọc theo nhóm như **Ảnh**, **Tài liệu**, **File nén** nếu cần.
3. Bấm nút chép cạnh MIME type.

**Tuỳ chọn:** **Kiểm tra một file** cho biết trình duyệt nhận file đó là kiểu gì, so với kiểu theo đuôi file trong bảng.

**Lưu ý:** Phần kiểm tra file chỉ dựa vào đuôi, không đọc nội dung, nên file bị đổi đuôi vẫn bị nhận sai. Từ khoá có dấu chấm mà không có dấu `/` được hiểu là tên file, vì vậy tìm `vnd.ms-excel` không ra; hãy gõ `application/vnd.ms-excel`.

## Kiểm tra SPF, DKIM, DMARC

`/network/email-security` · 🌐 Có kết nối ra ngoài: gửi tên miền cần kiểm tra tới Cloudflare DNS, dự phòng là Google DNS (DNS-over-HTTPS)

Chấm điểm trên thang 100 cho cấu hình bảo mật email của tên miền: MX, SPF, DMARC, DKIM, MTA-STS và TLS-RPT; BIMI chỉ để tham khảo. Dùng khi thư hay vào mục rác hoặc muốn chống giả mạo tên miền.

**Cách dùng**
1. Nhập **Tên miền hoặc địa chỉ email**. Với địa chỉ email, chỉ phần tên miền được dùng.
2. Bấm **Kiểm tra**.
3. Làm theo danh sách **Nên làm:** và phần **Cách sửa** ở từng mục.
4. Bấm **Chép báo cáo** nếu cần gửi cho người quản trị.

**Tuỳ chọn:** **Selector DKIM riêng (tuỳ chọn)** để thử thêm selector của bạn, cách nhau bằng dấu phẩy.

**Lưu ý:** DKIM chỉ tìm được theo tên selector, nên không thấy khoá trong các selector phổ biến chưa chắc là chưa bật. Hãy lấy giá trị `s=` trong header DKIM-Signature của một thư đã gửi. Với MTA-STS, công cụ chỉ xem bản ghi DNS, không tải tệp chính sách.

## Phân tích header email

`/network/email-header` · 🔒 Chạy trên máy bạn

Đọc header gốc của email để xem thư đi qua những máy chủ nào, chậm ở đâu, kết quả SPF/DKIM/DMARC và dấu hiệu giả mạo. Dùng khi nghi ngờ thư lừa đảo hoặc thư đến trễ.

**Cách dùng**
1. Lấy header gốc: trong Gmail, mở thư → ⋮ → "Hiện thư gốc".
2. Dán vào ô **Header email gốc**. Bấm **Dán mẫu** để xem thử.
3. Đọc **Tổng quan**, **Xác thực** và **Cảnh báo & nhận xét**.
4. Xem thời gian từng chặng ở **Đường đi của thư**.

**Lưu ý:** Kết quả xác thực lấy từ những gì máy chủ nhận đã ghi trong header (dòng Authentication-Results trên cùng); công cụ không tự kiểm tra lại chữ ký hay DNS. Không thấy cảnh báo không có nghĩa là thư an toàn. Chỉ phần header trước dòng trống đầu tiên được đọc.

## Xem trước link khi chia sẻ

`/network/og-preview` · 🌐 Có kết nối ra ngoài: ở chế độ URL, máy bạn (qua API đi kèm app) tải trang bạn nhập; ở cả hai chế độ, trình duyệt tải ảnh xem trước từ địa chỉ ghi trong trang

Xem link trông thế nào trên Facebook, Zalo, X, LinkedIn, Slack và Google; liệt kê thẻ Open Graph, Twitter Card còn thiếu hoặc chưa ổn.

**Cách dùng**
1. Chọn **Từ URL**, nhập địa chỉ rồi bấm **Xem trước**.
2. Hoặc chọn **Dán HTML**, dán mã nguồn trang (ít nhất phần `<head>`). Điền thêm URL trang nếu ảnh dùng đường dẫn tương đối.
3. Xem các thẻ mẫu, rồi sửa theo khung **Kiểm tra thẻ**.

**Lưu ý:** Chế độ **Từ URL** không dùng được trên bản web công khai; cần chạy app bằng `npm run dev` hoặc `npm run preview` qua `localhost`. Bản công khai tự mở chế độ **Dán HTML**. Hình xem trước chỉ gần đúng, và mỗi nền tảng có thể còn lưu thẻ cũ. Thẻ do JavaScript thêm vào sau không được thấy ở chế độ URL.

## Tạo & kiểm tra robots.txt

`/network/robots-txt` · 🔒 Chạy trên máy bạn

Tạo tệp robots.txt theo từng bot, chặn bot AI, và kiểm tra một URL có bị chặn hay không.

**Cách dùng**
1. Ở **Tạo robots.txt**, chọn một mẫu như **Chặn bot AI, cho phép tìm kiếm** hoặc tự điền **Disallow** và **Allow**.
2. Chọn bot trong **Chặn bot AI**, điền URL sitemap (mặc định là địa chỉ ví dụ, nhớ thay).
3. Bấm **Tải về**, hoặc **Kiểm tra** để chuyển nội dung sang phần kiểm tra.
4. Ở **Kiểm tra URL**, dán robots.txt, nhập URL và **User-agent** để xem được phép hay bị chặn, do dòng nào quyết định.

**Lưu ý:** Công cụ không tự tải robots.txt của website, bạn phải dán nội dung vào. Bot có nhóm riêng sẽ bỏ qua nhóm `*`; luật có đường dẫn dài nhất thắng. robots.txt chỉ là lời đề nghị, đừng dùng để giấu trang bí mật.

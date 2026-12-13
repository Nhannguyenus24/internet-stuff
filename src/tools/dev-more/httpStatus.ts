/** Mã trạng thái HTTP: toàn bộ mã đã đăng ký với IANA + vài mã không chuẩn hay gặp (nginx, Cloudflare). */
import { t } from '../../i18n/index.ts'

export interface HttpStatus {
  code: number
  /** Cụm lý do chuẩn (tiếng Anh, như trong phản hồi HTTP) */
  phrase: string
  desc: string
  /** Nguyên nhân thường gặp / nên làm gì */
  causes?: string
  /** Tài liệu định nghĩa */
  spec: string
  unofficial?: boolean
}

export const HTTP_STATUSES: HttpStatus[] = [
  // 1xx
  { code: 100, phrase: 'Continue', spec: 'RFC 9110', desc: t('Máy chủ đã nhận phần đầu yêu cầu, máy khách cứ gửi tiếp phần thân.'), causes: t('Máy khách gửi header Expect: 100-continue trước khi tải lên dữ liệu lớn.') },
  { code: 101, phrase: 'Switching Protocols', spec: 'RFC 9110', desc: t('Máy chủ đồng ý chuyển sang giao thức khác theo header Upgrade.'), causes: t('Mở kết nối WebSocket hoặc nâng lên HTTP/2 qua h2c.') },
  { code: 102, phrase: 'Processing', spec: 'RFC 2518', desc: t('Máy chủ đã nhận và đang xử lý, chưa có kết quả (WebDAV).'), causes: t('Thao tác WebDAV kéo dài; nay hầu như không còn dùng.') },
  { code: 103, phrase: 'Early Hints', spec: 'RFC 8297', desc: t('Gửi trước vài header (thường là Link) để trình duyệt tải sẵn tài nguyên trong lúc chờ phản hồi chính.'), causes: t('Máy chủ / CDN bật Early Hints để preload CSS, font.') },
  // 2xx
  { code: 200, phrase: 'OK', spec: 'RFC 9110', desc: t('Yêu cầu thành công; nội dung trả về tuỳ theo phương thức (GET trả dữ liệu, POST trả kết quả xử lý).') },
  { code: 201, phrase: 'Created', spec: 'RFC 9110', desc: t('Đã tạo tài nguyên mới; header Location thường trỏ tới tài nguyên đó.'), causes: t('POST / PUT tạo bản ghi mới thành công trong API REST.') },
  { code: 202, phrase: 'Accepted', spec: 'RFC 9110', desc: t('Đã nhận yêu cầu nhưng chưa xử lý xong — sẽ xử lý sau (bất đồng bộ).'), causes: t('Tác vụ chạy nền: xuất báo cáo, gửi email hàng loạt, chuyển mã video.') },
  { code: 203, phrase: 'Non-Authoritative Information', spec: 'RFC 9110', desc: t('Thành công, nhưng nội dung đã bị một proxy trung gian sửa đổi so với máy chủ gốc.') },
  { code: 204, phrase: 'No Content', spec: 'RFC 9110', desc: t('Thành công và không có nội dung trả về.'), causes: t('DELETE thành công, lưu cài đặt, phản hồi preflight CORS.') },
  { code: 205, phrase: 'Reset Content', spec: 'RFC 9110', desc: t('Thành công; máy khách nên xoá trắng biểu mẫu / giao diện đang nhập.') },
  { code: 206, phrase: 'Partial Content', spec: 'RFC 9110', desc: t('Chỉ trả một phần nội dung theo header Range.'), causes: t('Tua video, tải file tiếp tục khi bị ngắt, trình tải nhiều luồng.') },
  { code: 207, phrase: 'Multi-Status', spec: 'RFC 4918', desc: t('Thân phản hồi (XML) chứa nhiều mã trạng thái cho nhiều tài nguyên (WebDAV).') },
  { code: 208, phrase: 'Already Reported', spec: 'RFC 5842', desc: t('Các phần tử đã được liệt kê ở phần trước của phản hồi 207, không lặp lại (WebDAV).') },
  { code: 226, phrase: 'IM Used', spec: 'RFC 3229', desc: t('Máy chủ trả về kết quả của một phép biến đổi (delta encoding) áp lên tài nguyên.') },
  // 3xx
  { code: 300, phrase: 'Multiple Choices', spec: 'RFC 9110', desc: t('Có nhiều phiên bản của tài nguyên, máy khách tự chọn một.') },
  { code: 301, phrase: 'Moved Permanently', spec: 'RFC 9110', desc: t('Tài nguyên đã chuyển hẳn sang địa chỉ mới (header Location). Công cụ tìm kiếm chuyển thứ hạng sang địa chỉ mới.'), causes: t('Đổi tên miền, chuyển HTTP → HTTPS, bỏ / thêm www. Trình duyệt có thể đổi POST thành GET khi theo chuyển hướng.') },
  { code: 302, phrase: 'Found', spec: 'RFC 9110', desc: t('Tạm thời chuyển hướng sang địa chỉ khác; lần sau vẫn dùng địa chỉ cũ.'), causes: t('Chuyển về trang đăng nhập, chuyển sau khi gửi form, A/B test.') },
  { code: 303, phrase: 'See Other', spec: 'RFC 9110', desc: t('Xem kết quả ở địa chỉ khác bằng GET.'), causes: t('Mẫu Post/Redirect/Get: sau khi POST form, chuyển sang trang kết quả để F5 không gửi lại.') },
  { code: 304, phrase: 'Not Modified', spec: 'RFC 9110', desc: t('Nội dung chưa đổi kể từ bản trình duyệt đang lưu, cứ dùng bản trong cache.'), causes: t('Trình duyệt gửi If-None-Match / If-Modified-Since và ETag hoặc ngày sửa vẫn khớp.') },
  { code: 305, phrase: 'Use Proxy', spec: 'RFC 9110', desc: t('Đã bỏ — từng yêu cầu truy cập qua proxy; trình duyệt không còn hỗ trợ vì lý do bảo mật.') },
  { code: 307, phrase: 'Temporary Redirect', spec: 'RFC 9110', desc: t('Như 302 nhưng bắt buộc giữ nguyên phương thức và thân yêu cầu (POST vẫn là POST).'), causes: t('Chuyển hướng tạm của API; trình duyệt tự đổi sang HTTPS khi có HSTS (307 nội bộ).') },
  { code: 308, phrase: 'Permanent Redirect', spec: 'RFC 9110', desc: t('Như 301 nhưng bắt buộc giữ nguyên phương thức và thân yêu cầu.'), causes: t('Chuyển hẳn endpoint API sang địa chỉ mới mà vẫn nhận POST / PUT.') },
  // 4xx
  { code: 400, phrase: 'Bad Request', spec: 'RFC 9110', desc: t('Yêu cầu sai cú pháp hoặc dữ liệu không hợp lệ nên máy chủ không xử lý.'), causes: t('JSON gửi lên bị lỗi, thiếu tham số bắt buộc, header quá dài, cookie hỏng.') },
  { code: 401, phrase: 'Unauthorized', spec: 'RFC 9110', desc: t('Chưa xác thực: cần đăng nhập hoặc gửi thông tin xác thực hợp lệ.'), causes: t('Thiếu / hết hạn token, sai header Authorization, sai API key. Phản hồi kèm WWW-Authenticate.') },
  { code: 402, phrase: 'Payment Required', spec: 'RFC 9110', desc: t('Dành cho thanh toán trong tương lai; một số dịch vụ dùng khi hết hạn mức hoặc chưa trả phí.'), causes: t('Tài khoản API hết tín dụng, gói dịch vụ hết hạn.') },
  { code: 403, phrase: 'Forbidden', spec: 'RFC 9110', desc: t('Máy chủ hiểu yêu cầu nhưng từ chối — đã đăng nhập cũng không có quyền.'), causes: t('Không đủ quyền, bị chặn theo IP / quốc gia, tường lửa (WAF) chặn, quyền file trên máy chủ sai, thư mục không cho liệt kê.') },
  { code: 404, phrase: 'Not Found', spec: 'RFC 9110', desc: t('Không tìm thấy tài nguyên ở địa chỉ này.'), causes: t('Gõ sai URL, trang đã bị xoá / đổi đường dẫn, sai cấu hình rewrite của SPA, route API chưa khai báo.') },
  { code: 405, phrase: 'Method Not Allowed', spec: 'RFC 9110', desc: t('Địa chỉ này không nhận phương thức HTTP đã dùng; header Allow liệt kê các phương thức được phép.'), causes: t('Gửi POST tới route chỉ có GET, gọi nhầm PUT thay vì PATCH.') },
  { code: 406, phrase: 'Not Acceptable', spec: 'RFC 9110', desc: t('Máy chủ không có dạng nội dung nào khớp với header Accept của máy khách.') },
  { code: 407, phrase: 'Proxy Authentication Required', spec: 'RFC 9110', desc: t('Như 401 nhưng proxy đứng giữa đòi xác thực.'), causes: t('Mạng công ty bắt đăng nhập proxy.') },
  { code: 408, phrase: 'Request Timeout', spec: 'RFC 9110', desc: t('Máy khách gửi yêu cầu quá chậm, máy chủ đóng kết nối.'), causes: t('Mạng yếu, tải lên chậm, kết nối giữ lâu không dùng.') },
  { code: 409, phrase: 'Conflict', spec: 'RFC 9110', desc: t('Yêu cầu xung đột với trạng thái hiện tại của tài nguyên.'), causes: t('Tạo bản ghi trùng khoá duy nhất, sửa bản đã bị người khác sửa trước (xung đột phiên bản).') },
  { code: 410, phrase: 'Gone', spec: 'RFC 9110', desc: t('Tài nguyên đã bị xoá vĩnh viễn và sẽ không quay lại — rõ ràng hơn 404.'), causes: t('Gỡ hẳn sản phẩm / bài viết; báo công cụ tìm kiếm bỏ chỉ mục nhanh hơn.') },
  { code: 411, phrase: 'Length Required', spec: 'RFC 9110', desc: t('Máy chủ cần header Content-Length nhưng yêu cầu không có.') },
  { code: 412, phrase: 'Precondition Failed', spec: 'RFC 9110', desc: t('Điều kiện trong header (If-Match, If-Unmodified-Since…) không thoả.'), causes: t('Cập nhật có kiểm tra ETag nhưng tài nguyên đã bị sửa trước đó.') },
  { code: 413, phrase: 'Content Too Large', spec: 'RFC 9110', desc: t('Thân yêu cầu lớn hơn giới hạn máy chủ cho phép.'), causes: t('Tải file vượt client_max_body_size (nginx), upload_max_filesize (PHP) hoặc giới hạn của API.') },
  { code: 414, phrase: 'URI Too Long', spec: 'RFC 9110', desc: t('Địa chỉ URL dài quá mức máy chủ chấp nhận.'), causes: t('Nhét quá nhiều dữ liệu vào query string, vòng lặp chuyển hướng cộng dồn tham số.') },
  { code: 415, phrase: 'Unsupported Media Type', spec: 'RFC 9110', desc: t('Máy chủ không nhận kiểu nội dung đã gửi.'), causes: t('Gửi JSON mà thiếu Content-Type: application/json, tải lên định dạng file không hỗ trợ.') },
  { code: 416, phrase: 'Range Not Satisfiable', spec: 'RFC 9110', desc: t('Khoảng byte yêu cầu (header Range) nằm ngoài kích thước tài nguyên.') },
  { code: 417, phrase: 'Expectation Failed', spec: 'RFC 9110', desc: t('Máy chủ không đáp ứng được header Expect của yêu cầu.') },
  { code: 418, phrase: "I'm a teapot", spec: 'RFC 2324', desc: t('Mã đùa ngày Cá tháng Tư: "tôi là ấm trà, không pha cà phê được". Một số trang dùng để từ chối bot.') },
  { code: 421, phrase: 'Misdirected Request', spec: 'RFC 9110', desc: t('Yêu cầu tới nhầm máy chủ không phục vụ tên miền đó.'), causes: t('Tái sử dụng kết nối HTTP/2 cho tên miền khác, cấu hình SNI / chứng chỉ không khớp.') },
  { code: 422, phrase: 'Unprocessable Content', spec: 'RFC 9110', desc: t('Đúng cú pháp nhưng dữ liệu không hợp lệ về mặt nghiệp vụ.'), causes: t('Lỗi kiểm tra dữ liệu: email sai định dạng, mật khẩu quá ngắn (Laravel, Rails, FastAPI hay dùng).') },
  { code: 423, phrase: 'Locked', spec: 'RFC 4918', desc: t('Tài nguyên đang bị khoá (WebDAV).') },
  { code: 424, phrase: 'Failed Dependency', spec: 'RFC 4918', desc: t('Thất bại vì một thao tác khác mà nó phụ thuộc đã thất bại (WebDAV).') },
  { code: 425, phrase: 'Too Early', spec: 'RFC 8470', desc: t('Máy chủ không muốn xử lý yêu cầu có thể bị phát lại (gửi sớm qua TLS 0-RTT).') },
  { code: 426, phrase: 'Upgrade Required', spec: 'RFC 9110', desc: t('Máy khách phải chuyển sang giao thức khác (ghi trong header Upgrade) mới được phục vụ.') },
  { code: 428, phrase: 'Precondition Required', spec: 'RFC 6585', desc: t('Máy chủ bắt buộc yêu cầu phải có điều kiện (If-Match…) để tránh ghi đè lẫn nhau.') },
  { code: 429, phrase: 'Too Many Requests', spec: 'RFC 6585', desc: t('Gửi quá nhiều yêu cầu trong một khoảng thời gian (bị giới hạn tốc độ).'), causes: t('Vượt rate limit của API, bị chống DDoS / chống spam. Chờ theo header Retry-After rồi thử lại.') },
  { code: 431, phrase: 'Request Header Fields Too Large', spec: 'RFC 6585', desc: t('Header (hoặc một header) quá lớn.'), causes: t('Cookie phình to do lưu quá nhiều, token JWT dài. Xoá cookie của trang thường hết lỗi.') },
  { code: 451, phrase: 'Unavailable For Legal Reasons', spec: 'RFC 7725', desc: t('Không thể cung cấp vì lý do pháp lý.'), causes: t('Nội dung bị chặn theo yêu cầu của chính quyền hoặc khiếu nại bản quyền.') },
  // 5xx
  { code: 500, phrase: 'Internal Server Error', spec: 'RFC 9110', desc: t('Lỗi chung phía máy chủ — có sự cố bất ngờ khi xử lý.'), causes: t('Lỗi chưa bắt trong mã nguồn, lỗi cú pháp .htaccess, hết bộ nhớ, sai cấu hình. Xem log của máy chủ để biết chi tiết.') },
  { code: 501, phrase: 'Not Implemented', spec: 'RFC 9110', desc: t('Máy chủ không hỗ trợ chức năng cần để xử lý yêu cầu (vd. phương thức lạ).') },
  { code: 502, phrase: 'Bad Gateway', spec: 'RFC 9110', desc: t('Máy chủ trung gian (proxy, CDN, cân bằng tải) nhận phản hồi không hợp lệ từ máy chủ phía sau.'), causes: t('Ứng dụng phía sau bị sập / khởi động lại, PHP-FPM hoặc Node chết, sai cổng upstream trong nginx.') },
  { code: 503, phrase: 'Service Unavailable', spec: 'RFC 9110', desc: t('Máy chủ tạm thời không phục vụ được.'), causes: t('Quá tải, đang bảo trì, hết tiến trình xử lý. Có thể kèm Retry-After.') },
  { code: 504, phrase: 'Gateway Timeout', spec: 'RFC 9110', desc: t('Máy chủ trung gian chờ máy chủ phía sau quá lâu mà không có phản hồi.'), causes: t('Truy vấn cơ sở dữ liệu chậm, gọi API ngoài bị treo, proxy_read_timeout quá ngắn.') },
  { code: 505, phrase: 'HTTP Version Not Supported', spec: 'RFC 9110', desc: t('Máy chủ không hỗ trợ phiên bản HTTP của yêu cầu.') },
  { code: 506, phrase: 'Variant Also Negotiates', spec: 'RFC 2295', desc: t('Lỗi cấu hình thương lượng nội dung: phiên bản được chọn lại tự thương lượng tiếp, tạo vòng lặp.') },
  { code: 507, phrase: 'Insufficient Storage', spec: 'RFC 4918', desc: t('Máy chủ không đủ dung lượng lưu trữ để hoàn tất yêu cầu (WebDAV).'), causes: t('Ổ đĩa máy chủ đầy, hết hạn mức lưu trữ.') },
  { code: 508, phrase: 'Loop Detected', spec: 'RFC 5842', desc: t('Máy chủ phát hiện vòng lặp vô hạn khi xử lý (WebDAV).') },
  { code: 510, phrase: 'Not Extended', spec: 'RFC 2774', desc: t('Cần thêm phần mở rộng HTTP mới xử lý được (đã lỗi thời).') },
  { code: 511, phrase: 'Network Authentication Required', spec: 'RFC 6585', desc: t('Cần đăng nhập vào mạng trước khi truy cập Internet.'), causes: t('Wi-Fi quán cà phê, khách sạn, sân bay có trang đăng nhập (captive portal).') },
  // Không chuẩn
  { code: 444, phrase: 'No Response', spec: 'nginx', unofficial: true, desc: t('nginx đóng kết nối mà không gửi gì — thường dùng để chặn bot, yêu cầu độc hại.') },
  { code: 499, phrase: 'Client Closed Request', spec: 'nginx', unofficial: true, desc: t('Máy khách đóng kết nối trước khi máy chủ kịp trả lời (chỉ thấy trong log nginx).'), causes: t('Người dùng tắt tab / bấm dừng, ứng dụng hết thời gian chờ trước máy chủ.') },
  { code: 520, phrase: 'Web Server Returned an Unknown Error', spec: 'Cloudflare', unofficial: true, desc: t('Máy chủ gốc trả về phản hồi trống hoặc lạ mà Cloudflare không hiểu.') },
  { code: 521, phrase: 'Web Server Is Down', spec: 'Cloudflare', unofficial: true, desc: t('Máy chủ gốc từ chối kết nối từ Cloudflare.'), causes: t('Máy chủ web đã tắt, hoặc tường lửa chặn dải IP của Cloudflare.') },
  { code: 522, phrase: 'Connection Timed Out', spec: 'Cloudflare', unofficial: true, desc: t('Cloudflare không kết nối TCP được tới máy chủ gốc trong thời gian cho phép.'), causes: t('Máy chủ quá tải, sai IP trong DNS, tường lửa lặng lẽ bỏ gói tin.') },
  { code: 523, phrase: 'Origin Is Unreachable', spec: 'Cloudflare', unofficial: true, desc: t('Cloudflare không tìm được đường tới máy chủ gốc.'), causes: t('Bản ghi DNS trỏ sai IP, sự cố định tuyến.') },
  { code: 524, phrase: 'A Timeout Occurred', spec: 'Cloudflare', unofficial: true, desc: t('Đã kết nối được nhưng máy chủ gốc không trả lời trong 100 giây.'), causes: t('Tác vụ chạy quá lâu — nên chuyển sang xử lý nền.') },
  { code: 525, phrase: 'SSL Handshake Failed', spec: 'Cloudflare', unofficial: true, desc: t('Bắt tay SSL/TLS giữa Cloudflare và máy chủ gốc thất bại.') },
  { code: 526, phrase: 'Invalid SSL Certificate', spec: 'Cloudflare', unofficial: true, desc: t('Chứng chỉ SSL của máy chủ gốc không hợp lệ (chế độ Full strict).'), causes: t('Chứng chỉ hết hạn, tự ký, hoặc không khớp tên miền.') },
].sort((a, b) => a.code - b.code)

export const STATUS_CLASSES: { id: number; label: string; color: 'info' | 'success' | 'primary' | 'warning' | 'error' }[] = [
  { id: 1, label: t('1xx — Thông tin'), color: 'info' },
  { id: 2, label: t('2xx — Thành công'), color: 'success' },
  { id: 3, label: t('3xx — Chuyển hướng'), color: 'primary' },
  { id: 4, label: t('4xx — Lỗi phía máy khách'), color: 'warning' },
  { id: 5, label: t('5xx — Lỗi phía máy chủ'), color: 'error' },
]

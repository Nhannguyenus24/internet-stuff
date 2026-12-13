-- Góp ý người dùng gửi từ hộp thoại "Góp ý" (functions/api/feedback.ts ghi, skill read-feedback đọc)
CREATE TABLE feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  tool TEXT,                -- id công cụ (vd "ide"), NULL nếu gửi từ trang chủ
  path TEXT,                -- đường dẫn trang, không kèm mã ngôn ngữ
  lang TEXT,                -- ngôn ngữ giao diện
  version TEXT,             -- phiên bản app (vd "2.5.0")
  rating INTEGER CHECK (rating IN (-1, 1)), -- 👍 = 1, 👎 = -1, NULL = không chọn
  message TEXT,
  email TEXT,               -- người dùng tự điền nếu muốn được trả lời
  ua TEXT,                  -- trình duyệt (rút gọn)
  ip_hash TEXT,             -- SHA-256 của IP + ngày: chỉ để giới hạn số lần gửi, không ngược ra IP được
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'done', 'spam')),
  note TEXT                 -- ghi chú nội bộ khi xử lý
);
CREATE INDEX feedback_ip_time ON feedback (ip_hash, created_at);
CREATE INDEX feedback_status ON feedback (status, created_at);

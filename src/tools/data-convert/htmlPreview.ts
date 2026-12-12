import { language, t } from '../../i18n/index.ts'
/** CSS tối thiểu để bảng dễ đọc — cũng là phần "kèm CSS" khi xuất file HTML hoàn chỉnh. */
export const TABLE_CSS = `table { border-collapse: collapse; font-family: system-ui, sans-serif; font-size: 16px; }
th, td { border: 1px solid #8a94a3; padding: 6px 10px; text-align: left; vertical-align: top; }
th { background: #e9edf2; }
tbody tr:nth-child(even) { background: #f6f7f9; }`

/** Trang HTML hoàn chỉnh bọc quanh mã <table>. Chỉ dùng để hiển thị trong iframe sandbox hoặc tải về. */
export function tablePreviewDocument(tableHtml: string, title = t('Bảng dữ liệu')): string {
  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return `<!doctype html>
<html lang="${language().code}">
<head>
<meta charset="utf-8">
<title>${safeTitle}</title>
<style>
body { margin: 12px; color: #1b222c; background: #fff; }
${TABLE_CSS}
</style>
</head>
<body>
${tableHtml}</body>
</html>
`
}

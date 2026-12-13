/**
 * Rút gọn SQL về một dòng: bỏ chú thích, gộp khoảng trắng — chuỗi, định danh trong ngoặc và
 * chuỗi $tag$ của PostgreSQL được giữ nguyên từng ký tự.
 */

export interface MinifySqlOptions {
  /** `#` mở đầu chú thích một dòng (MySQL, MariaDB, BigQuery…) */
  hashComments?: boolean
  /** `\'` trong chuỗi là ký tự thoát (MySQL, BigQuery, Spark…) */
  backslashEscapes?: boolean
  /** Giữ chú thích dạng /*! … *\/ và /*+ … *\/ (gợi ý cho MySQL / Oracle) */
  keepHints?: boolean
}

/** Không cần khoảng trắng sau các ký tự này… */
const NO_SPACE_AFTER = new Set(['(', ',', ';'])
/** …và trước các ký tự này */
const NO_SPACE_BEFORE = new Set(['(', ')', ',', ';'])

export function minifySql(sql: string, o: MinifySqlOptions = {}): string {
  const out: string[] = []
  let pendingSpace = false
  const emit = (s: string) => {
    if (pendingSpace && out.length) {
      const prev = out[out.length - 1]
      const last = prev[prev.length - 1]
      if (!NO_SPACE_AFTER.has(last) && !NO_SPACE_BEFORE.has(s[0])) out.push(' ')
    }
    pendingSpace = false
    out.push(s)
  }

  let i = 0
  const n = sql.length
  while (i < n) {
    const c = sql[i]
    const next = sql[i + 1]
    // Khoảng trắng
    if (/\s/.test(c)) {
      pendingSpace = true
      i++
      continue
    }
    // Chú thích một dòng
    if ((c === '-' && next === '-') || (c === '#' && o.hashComments)) {
      const end = sql.indexOf('\n', i)
      i = end === -1 ? n : end
      pendingSpace = true
      continue
    }
    // Chú thích khối (lồng nhau được trong PostgreSQL — đếm cấp để an toàn)
    if (c === '/' && next === '*') {
      let depth = 0
      let j = i
      while (j < n) {
        if (sql[j] === '/' && sql[j + 1] === '*') {
          depth++
          j += 2
        } else if (sql[j] === '*' && sql[j + 1] === '/') {
          depth--
          j += 2
          if (depth === 0) break
        } else j++
      }
      const text = sql.slice(i, j)
      if (o.keepHints && (text.startsWith('/*!') || text.startsWith('/*+'))) emit(text)
      else pendingSpace = true
      i = j
      continue
    }
    // Chuỗi và định danh trong ngoặc
    if (c === "'" || c === '"' || c === '`' || c === '[') {
      const close = c === '[' ? ']' : c
      let j = i + 1
      while (j < n) {
        if (o.backslashEscapes && sql[j] === '\\' && c !== '[') {
          j += 2
          continue
        }
        if (sql[j] === close) {
          if (sql[j + 1] === close && c !== '[') {
            j += 2 // '' hoặc "" bên trong
            continue
          }
          break
        }
        j++
      }
      emit(sql.slice(i, Math.min(j + 1, n)))
      i = j + 1
      continue
    }
    // Chuỗi $tag$ … $tag$ (PostgreSQL)
    if (c === '$') {
      const m = /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(i, i + 64))
      if (m) {
        const end = sql.indexOf(m[0], i + m[0].length)
        const stop = end === -1 ? n : end + m[0].length
        emit(sql.slice(i, stop))
        i = stop
        continue
      }
    }
    // Từ / số / toán tử: gom đến khoảng trắng hoặc ký tự đặc biệt kế tiếp
    let j = i + 1
    if (/[\w$@:.À-￿]/.test(c)) {
      while (j < n && /[\w$@:.À-￿]/.test(sql[j]) && !(sql[j] === ':' && sql[j + 1] === ':')) j++
    }
    emit(sql.slice(i, j))
    i = j
  }
  return out.join('').trim()
}

/// <reference lib="webworker" />
// SQLite thật (sql.js — SQLite biên dịch sang WebAssembly). Mỗi lần chạy là một CSDL mới trong bộ nhớ.
import initSqlJs from 'sql.js'
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'
import { done, err, out, type RunRequest } from './protocol.ts'

const fmt = (tpl: string | undefined, n: number) => (tpl ?? '{n}').replace('{n}', String(n))

function cell(v: unknown) {
  if (v === null) return 'NULL'
  if (v instanceof Uint8Array) return `<BLOB ${v.length} B>`
  return String(v)
}

function table(cols: string[], rows: unknown[][]) {
  const body = rows.map((r) => r.map(cell))
  const w = cols.map((c, i) => Math.min(60, Math.max(c.length, ...body.map((r) => r[i].length))))
  const fit = (s: string, i: number) => (s.length > w[i] ? s.slice(0, w[i] - 1) + '…' : s.padEnd(w[i]))
  const line = (cells: string[]) => '│ ' + cells.map(fit).join(' │ ') + ' │'
  const sep = (l: string, m: string, r: string) => l + w.map((x) => '─'.repeat(x + 2)).join(m) + r
  return [sep('┌', '┬', '┐'), line(cols), sep('├', '┼', '┤'), ...body.map(line), sep('└', '┴', '┘')].join('\n')
}

let SQL: Promise<Awaited<ReturnType<typeof initSqlJs>>> | null = null

self.onmessage = async (e: MessageEvent<RunRequest>) => {
  const { code, texts = {} } = e.data
  SQL ??= initSqlJs({ locateFile: () => wasmUrl })
  const db = new (await SQL).Database()
  let exit = 0
  let last = ''
  const it = db.iterateStatements(code)
  let stepping = false
  try {
    for (const stmt of it) {
      stepping = true
      last = stmt.getSQL()
      const cols = stmt.getColumnNames()
      if (cols.length) {
        const rows: unknown[][] = []
        while (stmt.step()) {
          if (rows.length < 1000) rows.push(stmt.get())
          else rows.length++
        }
        const shown = rows.filter(Boolean)
        out(table(cols, shown))
        out(
          fmt(texts.rows, rows.length) +
            (rows.length > shown.length ? ' ' + fmt(texts.shown, shown.length) : '') +
            '\n',
        )
      } else {
        while (stmt.step()) {
          /* chạy hết */
        }
        const n = db.getRowsModified()
        if (/^\s*(insert|update|delete|replace)/i.test(last)) out(fmt(texts.changed, n) + '\n')
      }
      stmt.free()
      stepping = false
    }
  } catch (ex) {
    const msg = ex instanceof Error ? ex.message : String(ex)
    // lỗi lúc chạy → câu vừa chạy; lỗi lúc chuẩn bị câu kế tiếp → câu đó nằm đầu phần SQL còn lại
    let where = last
    if (!stepping) {
      try {
        where = it.getRemainingSQL() || last
      } catch {
        // giữ câu vừa chạy
      }
    }
    err(`${msg}${where ? `\n  → ${where.trim().split('\n')[0].slice(0, 120)}` : ''}`)
    exit = 1
  } finally {
    db.close()
  }
  done(exit)
}

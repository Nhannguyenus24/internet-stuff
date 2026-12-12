/** Chạy biểu thức chính quy cho Regex Tester (gọi trong worker để biểu thức "nổ" không làm đơ trang). */

export interface RegexMatch {
  index: number
  end: number
  text: string
  /** Nhóm bắt theo số: groups[0] là nhóm 1 */
  groups: (string | undefined)[]
  named: Record<string, string | undefined>
}

export interface RegexSegment {
  text: string
  /** Thứ tự chỗ khớp (để tô màu xen kẽ); undefined = không khớp */
  match?: number
}

export interface RegexResult {
  error?: string
  matches: RegexMatch[]
  /** Tổng số chỗ khớp (có thể nhiều hơn số phần tử trong `matches`) */
  count: number
  /** Danh sách / tô sáng bị cắt bớt vì quá dài */
  truncated: boolean
  segments: RegexSegment[]
  /** Kết quả thay thế; undefined khi không có chuỗi thay */
  replaced?: string
  /** Tên của từng nhóm bắt theo thứ tự (undefined = nhóm không tên) */
  groupNames: (string | undefined)[]
  groupCount: number
}

/** Tên nhóm bắt theo đúng thứ tự xuất hiện trong biểu thức. */
function namesByIndex(pattern: string): (string | undefined)[] {
  const out: (string | undefined)[] = []
  let inClass = false
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i]
    if (c === '\\') i++
    else if (inClass) inClass = c !== ']'
    else if (c === '[') inClass = true
    else if (c === '(') {
      if (pattern[i + 1] !== '?') out.push(undefined)
      else {
        const m = /^\?<([A-Za-z_$][\w$]*)>/.exec(pattern.slice(i + 1))
        if (m) out.push(m[1])
      }
    }
  }
  return out
}

export const MAX_MATCHES = 1000
export const MAX_PREVIEW_CHARS = 50_000

export function runRegex(pattern: string, flags: string, text: string, replacement: string | null): RegexResult {
  const empty: RegexResult = { matches: [], count: 0, truncated: false, segments: [{ text }], groupNames: [], groupCount: 0 }
  if (pattern === '') return { ...empty, replaced: replacement === null ? undefined : text }
  let re: RegExp
  try {
    re = new RegExp(pattern, flags)
  } catch (e) {
    return { ...empty, error: e instanceof Error ? e.message : String(e) }
  }

  // Đếm số nhóm bắt bằng cách khớp với chuỗi rỗng qua một biểu thức "luôn khớp"
  let groupCount = 0
  try {
    const probe = new RegExp(`${pattern}|`, flags.replace(/[gy]/g, '')).exec('')
    groupCount = probe ? probe.length - 1 : 0
  } catch {
    // bỏ qua
  }
  const names = namesByIndex(pattern)
  const groupNames = names.length === groupCount ? names : []

  const all: RegExpExecArray[] = []
  let count = 0
  if (re.global) {
    for (const m of text.matchAll(re)) {
      if (count++ < MAX_MATCHES) all.push(m as RegExpExecArray)
    }
  } else {
    const m = re.exec(text)
    if (m) {
      all.push(m)
      count = 1
    }
  }

  const matches: RegexMatch[] = all.map((m) => ({
    index: m.index,
    end: m.index + m[0].length,
    text: m[0],
    groups: m.slice(1),
    named: m.groups ? { ...m.groups } : {},
  }))

  const segments: RegexSegment[] = []
  const limit = Math.min(text.length, MAX_PREVIEW_CHARS)
  let pos = 0
  matches.forEach((m, i) => {
    if (m.index >= limit || m.end === m.index) return
    if (m.index > pos) segments.push({ text: text.slice(pos, m.index) })
    const end = Math.min(m.end, limit)
    segments.push({ text: text.slice(m.index, end), match: i })
    pos = end
  })
  if (pos < limit) segments.push({ text: text.slice(pos, limit) })

  let replaced: string | undefined
  if (replacement !== null) {
    re.lastIndex = 0
    replaced = text.replace(re, replacement)
  }

  return {
    matches,
    count,
    truncated: count > MAX_MATCHES || text.length > MAX_PREVIEW_CHARS,
    segments,
    replaced,
    groupNames,
    groupCount,
  }
}

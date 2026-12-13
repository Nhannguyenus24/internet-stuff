/** Quyền Unix: số bát phân ↔ ký hiệu rwx ↔ biểu thức chmod (u+x,go-w…). Mode là số 12 bit (0–0o7777). */

export const SETUID = 0o4000
export const SETGID = 0o2000
export const STICKY = 0o1000

/** "755", "0644", "4755" → số; sai thì null. */
export function parseOctal(text: string): number | null {
  const s = text.trim().replace(/^0o/i, '')
  if (!/^[0-7]{1,4}$/.test(s)) return null
  return parseInt(s, 8)
}

/** Số → "755" (3 chữ số) hoặc "4755" khi có bit đặc biệt. */
export function toOctal(mode: number, always4 = false): string {
  const s = (mode & 0o7777).toString(8)
  return always4 || mode & 0o7000 ? s.padStart(4, '0') : s.padStart(3, '0')
}

/** Số → "rwxr-xr-x" (có s/S/t/T cho bit đặc biệt). */
export function toSymbolic(mode: number): string {
  const tri = (bits: number, special: boolean, ch: 's' | 't') =>
    (bits & 4 ? 'r' : '-') + (bits & 2 ? 'w' : '-') + (special ? (bits & 1 ? ch : ch.toUpperCase()) : bits & 1 ? 'x' : '-')
  return (
    tri((mode >> 6) & 7, Boolean(mode & SETUID), 's') +
    tri((mode >> 3) & 7, Boolean(mode & SETGID), 's') +
    tri(mode & 7, Boolean(mode & STICKY), 't')
  )
}

/** "rwxr-xr-x" hoặc "-rwxr-xr-x" / "drwxr-xr-x" (như ls -l) → số. */
export function parseSymbolic(text: string): number | null {
  let s = text.trim()
  if (s.length === 10 && /^[-dlbcps]/.test(s)) s = s.slice(1)
  // ls -l có thể thêm "." (SELinux) hoặc "+" (ACL) ở cuối
  if (s.length === 10 && /[.+@]$/.test(s)) s = s.slice(0, 9)
  if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(s)) return null
  let mode = 0
  const triple = (i: number, shift: number, specialBit: number, sp: string) => {
    if (s[i] === 'r') mode |= 4 << shift
    if (s[i + 1] === 'w') mode |= 2 << shift
    const x = s[i + 2]
    if (x === 'x' || x === sp) mode |= 1 << shift
    if (x === sp || x === sp.toUpperCase()) mode |= specialBit
  }
  triple(0, 6, SETUID, 's')
  triple(3, 3, SETGID, 's')
  triple(6, 0, STICKY, 't')
  return mode
}

/**
 * Áp biểu thức kiểu chmod lên mode hiện có: "u+x", "go-w", "a=r,u+w", "u=rwx,g=rx,o=", "+t", "g+s", "o=u".
 * `isDir` để xử lý X (chỉ thêm x cho thư mục hoặc khi đã có x ở đâu đó).
 */
export function applySymbolic(mode: number, expr: string, isDir = false): number | null {
  const clauses = expr.replace(/\s+/g, '').split(',')
  if (!clauses.length || clauses.some((c) => !c)) return null
  let m = mode & 0o7777
  for (const clause of clauses) {
    const re = /^([ugoa]*)((?:[-+=](?:[rwxXst]*|[ugo]))+)$/
    const match = re.exec(clause)
    if (!match) return null
    const who = match[1] || 'a'
    const users = new Set(who.includes('a') ? ['u', 'g', 'o'] : who.split(''))
    for (const op of match[2].matchAll(/([-+=])([rwxXst]*|[ugo])/g)) {
      const [, sign, perms] = op
      let bits = 0
      if (/^[ugo]$/.test(perms)) {
        // Sao chép quyền từ nhóm khác: o=u
        const src = perms === 'u' ? (m >> 6) & 7 : perms === 'g' ? (m >> 3) & 7 : m & 7
        for (const u of users) bits |= src << (u === 'u' ? 6 : u === 'g' ? 3 : 0)
      } else {
        for (const p of perms) {
          for (const u of users) {
            const shift = u === 'u' ? 6 : u === 'g' ? 3 : 0
            if (p === 'r') bits |= 4 << shift
            if (p === 'w') bits |= 2 << shift
            if (p === 'x') bits |= 1 << shift
            if (p === 'X' && (isDir || m & 0o111)) bits |= 1 << shift
            if (p === 's' && u === 'u') bits |= SETUID
            if (p === 's' && u === 'g') bits |= SETGID
          }
          if (p === 't' && users.has('o')) bits |= STICKY
        }
      }
      if (sign === '+') m |= bits
      else if (sign === '-') m &= ~bits
      else {
        let mask = 0
        for (const u of users) mask |= 7 << (u === 'u' ? 6 : u === 'g' ? 3 : 0)
        if (users.has('u')) mask |= SETUID
        if (users.has('g')) mask |= SETGID
        if (users.has('o')) mask |= STICKY
        m = (m & ~mask) | bits
      }
    }
  }
  return m & 0o7777
}

/** Mode → biểu thức "u=rwx,g=rx,o=rx" (thêm s/t nếu có) — tương đương chmod số. */
export function toSymbolicExpr(mode: number): string {
  const part = (who: string, bits: number, special: string) =>
    `${who}=${bits & 4 ? 'r' : ''}${bits & 2 ? 'w' : ''}${bits & 1 ? 'x' : ''}${special}`
  return [
    part('u', (mode >> 6) & 7, mode & SETUID ? 's' : ''),
    part('g', (mode >> 3) & 7, mode & SETGID ? 's' : ''),
    part('o', mode & 7, mode & STICKY ? 't' : ''),
  ].join(',')
}

/** Trích một chuỗi shell an toàn: tên file có dấu cách / ký tự đặc biệt được bọc nháy đơn. */
export function shellQuote(s: string): string {
  if (s === '') return "''"
  return /^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`
}

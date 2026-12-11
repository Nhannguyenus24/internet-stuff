/** Chuẩn hoá thứ người dùng dán vào (URL, tên miền có dấu, có dấu chấm cuối…) thành tên máy chủ ASCII. */
export function cleanHost(input: string): string | null {
  let s = input.trim()
  if (!s) return null
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `http://${s}`
  try {
    const host = new URL(s).hostname.replace(/\.$/, '').toLowerCase()
    return host || null
  } catch {
    return null
  }
}

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/

export function isIPv4(s: string): boolean {
  return IPV4.test(s)
}

/** new URL trả IPv6 trong ngoặc vuông */
export function stripBrackets(host: string): string {
  return host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host
}

export function isDomain(host: string): boolean {
  return /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+(xn--[a-z0-9-]+|[a-z]{2,63})$/.test(host)
}

/** Thêm https:// nếu người dùng chỉ gõ tên miền. */
export function cleanUrl(input: string): string | null {
  let s = input.trim()
  if (!s) return null
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`
  try {
    const u = new URL(s)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

// --- Punycode (RFC 3492) — trình duyệt không có sẵn hàm đổi xn-- về Unicode ---

function decodeLabel(label: string): string {
  if (!label.toLowerCase().startsWith('xn--')) return label
  const input = label.slice(4)
  const base = 36
  const tMin = 1
  const tMax = 26
  const output: number[] = []
  const lastDash = input.lastIndexOf('-')
  for (let i = 0; i < Math.max(lastDash, 0); i++) output.push(input.charCodeAt(i))
  let n = 128
  let bias = 72
  let i = 0
  let pos = lastDash >= 0 ? lastDash + 1 : 0
  while (pos < input.length) {
    const oldI = i
    let w = 1
    for (let k = base; ; k += base) {
      if (pos >= input.length) return label
      const c = input.charCodeAt(pos++)
      const digit = c >= 48 && c <= 57 ? c - 22 : c >= 97 && c <= 122 ? c - 97 : c >= 65 && c <= 90 ? c - 65 : -1
      if (digit < 0) return label
      i += digit * w
      const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias
      if (digit < t) break
      w *= base - t
    }
    const len = output.length + 1
    // adapt bias
    let delta = oldI === 0 ? Math.floor((i - oldI) / 700) : (i - oldI) >> 1
    delta += Math.floor(delta / len)
    let k = 0
    while (delta > ((base - tMin) * tMax) >> 1) {
      delta = Math.floor(delta / (base - tMin))
      k += base
    }
    bias = k + Math.floor(((base - tMin + 1) * delta) / (delta + 38))
    n += Math.floor(i / len)
    i %= len
    output.splice(i++, 0, n)
  }
  try {
    return String.fromCodePoint(...output)
  } catch {
    return label
  }
}

/** xn--… → dạng Unicode dễ đọc (tên không có xn-- giữ nguyên). */
export function toUnicodeHost(host: string): string {
  return host.split('.').map(decodeLabel).join('.')
}

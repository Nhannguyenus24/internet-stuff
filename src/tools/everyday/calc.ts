/** Phép tính của nhóm công cụ hằng ngày. Logic thuần, không phụ thuộc React/i18n. */

// ───────────────────────── Chia tiền nhóm ─────────────────────────

export interface Expense {
  amount: number
  payer: string
  /** Những người cùng chịu khoản này */
  sharers: string[]
}
export interface Transfer {
  from: string
  to: string
  amount: number
}

/**
 * Ai cần chuyển cho ai. Tính bằng đơn vị tiền nhỏ nhất (`digits` chữ số lẻ) để không lệch do làm tròn; phần lẻ khi
 * chia không hết dồn cho những người đứng đầu danh sách. Ghép người nợ nhiều nhất với người được nhận nhiều nhất,
 * nên tối đa (số người − 1) lượt chuyển.
 */
export function settle(people: string[], expenses: Expense[], digits: number) {
  const unit = 10 ** digits
  const paid = new Map(people.map((p) => [p, 0]))
  const share = new Map(people.map((p) => [p, 0]))
  for (const e of expenses) {
    const sharers = people.filter((p) => e.sharers.includes(p))
    const total = Math.round(e.amount * unit)
    if (!paid.has(e.payer) || sharers.length === 0 || !(total > 0)) continue
    paid.set(e.payer, paid.get(e.payer)! + total)
    const each = Math.floor(total / sharers.length)
    const extra = total - each * sharers.length
    sharers.forEach((p, i) => share.set(p, share.get(p)! + each + (i < extra ? 1 : 0)))
  }
  const balance = people.map((p) => ({ p, v: paid.get(p)! - share.get(p)! }))
  const transfers: Transfer[] = []
  for (;;) {
    const debtor = balance.reduce((a, b) => (b.v < a.v ? b : a), { p: '', v: 0 })
    const creditor = balance.reduce((a, b) => (b.v > a.v ? b : a), { p: '', v: 0 })
    if (debtor.v === 0 || creditor.v === 0) break
    const v = Math.min(-debtor.v, creditor.v)
    debtor.v += v
    creditor.v -= v
    transfers.push({ from: debtor.p, to: creditor.p, amount: v / unit })
  }
  return {
    transfers,
    total: [...paid.values()].reduce((a, b) => a + b, 0) / unit,
    people: people.map((p) => ({ name: p, paid: paid.get(p)! / unit, share: share.get(p)! / unit })),
  }
}

// ───────────────────────── Giá theo đơn vị ─────────────────────────

/** Hệ số quy về đơn vị gốc của từng loại (kg, lít, cái). */
export const UNIT_KINDS = {
  weight: { base: 'kg', units: { g: 0.001, kg: 1 } },
  volume: { base: 'l', units: { ml: 0.001, l: 1 } },
  count: { base: 'pc', units: { pc: 1 } },
} as const satisfies Record<string, { base: string; units: Record<string, number> }>
export type UnitKind = keyof typeof UNIT_KINDS

// ───────────────────────── Giá bán & lợi nhuận ─────────────────────────

/** `feePct`: phí theo % giá bán; `fixed`: phí cố định mỗi đơn. */
export function profitOf(cost: number, price: number, feePct: number, fixed: number) {
  const fees = (price * feePct) / 100 + fixed
  const profit = price - fees - cost
  return { fees, profit, margin: (profit / price) * 100, markup: (profit / cost) * 100, breakEven: priceFor(cost, 0, feePct, fixed) }
}

/** Giá bán để lãi `marginPct`% trên giá bán sau mọi phí; NaN nếu phí + lãi ≥ 100%. */
export function priceFor(cost: number, marginPct: number, feePct: number, fixed: number): number {
  const rest = 1 - (feePct + marginPct) / 100
  return rest > 1e-9 ? (cost + fixed) / rest : NaN
}

// ───────────────────────── Điểm trung bình ─────────────────────────

export function weightedAverage(rows: { score: number; weight: number }[]) {
  const weight = rows.reduce((a, r) => a + r.weight, 0)
  const sum = rows.reduce((a, r) => a + r.score * r.weight, 0)
  return { weight, sum, average: weight > 0 ? sum / weight : NaN }
}

/** Điểm trung bình cần đạt ở `rest` tín chỉ còn lại để cả khoá đạt `target`. */
export const neededScore = (sum: number, weight: number, target: number, rest: number) => (target * (weight + rest) - sum) / rest

// ───────────────────────── Đếm ngược ─────────────────────────

export function splitDuration(ms: number) {
  const s = Math.floor(Math.abs(ms) / 1000)
  return { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 }
}

/** "2027-02-06T00:00" (giờ địa phương) → Date; null nếu sai dạng hoặc ngày không có thật. */
export function parseLocal(text: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(text)
  if (!m) return null
  const [y, mo, d, h, mi] = m.slice(1).map(Number)
  const date = new Date(y, mo - 1, d, h, mi)
  return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d && h < 24 && mi < 60 ? date : null
}

const p2 = (n: number) => String(n).padStart(2, '0')
export const toLocal = (y: number, m: number, d: number) => `${y}-${p2(m)}-${p2(d)}T00:00`

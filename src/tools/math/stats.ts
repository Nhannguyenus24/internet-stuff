import { parseNumber } from './number.ts'

export interface ParsedNumbers {
  values: number[]
  /** Những mẩu không đọc được thành số */
  invalid: string[]
}

/**
 * Tách dãy số từ văn bản dán vào. Phân cách: khoảng trắng, xuống dòng, chấm phẩy, gạch đứng,
 * và dấu phẩy — trừ khi `commaDecimal` bật (khi đó "1,5" là một số).
 */
export function parseNumbers(text: string, commaDecimal: boolean): ParsedNumbers {
  const tokens = text.split(commaDecimal ? /[\s;|]+/ : /[\s;|,]+/).filter(Boolean)
  const values: number[] = []
  const invalid: string[] = []
  for (const tok of tokens) {
    const n = commaDecimal ? parseNumber(tok) : /,/.test(tok) ? NaN : Number(tok.replace(/−/g, '-'))
    if (Number.isFinite(n) && tok.trim() !== '') values.push(n)
    else invalid.push(tok)
  }
  return { values, invalid }
}

export interface Stats {
  count: number
  sum: number
  mean: number
  median: number
  /** Rỗng nếu mọi giá trị xuất hiện như nhau */
  modes: number[]
  modeCount: number
  min: number
  max: number
  range: number
  variancePopulation: number
  /** NaN khi chỉ có 1 giá trị */
  varianceSample: number
  sdPopulation: number
  sdSample: number
  /** NaN nếu có số ≤ 0 */
  geometricMean: number
}

/** Tổng Kahan — giảm sai số cộng dồn (0.1 + 0.2 + 0.3…). */
function ksum(xs: number[]): number {
  let sum = 0
  let c = 0
  for (const x of xs) {
    const y = x - c
    const t = sum + y
    c = t - sum - y
    sum = t
  }
  return sum
}

export function computeStats(xs: number[]): Stats | null {
  const n = xs.length
  if (n === 0) return null
  const sorted = xs.toSorted((a, b) => a - b)
  const sum = ksum(xs)
  const mean = sum / n
  const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2
  const freq = new Map<number, number>()
  for (const x of xs) freq.set(x, (freq.get(x) ?? 0) + 1)
  const modeCount = Math.max(...freq.values())
  const modes =
    freq.size === 1 || [...freq.values()].some((c) => c !== modeCount)
      ? [...freq.entries()].filter(([, c]) => c === modeCount).map(([v]) => v).sort((a, b) => a - b)
      : []
  const ss = ksum(xs.map((x) => (x - mean) ** 2))
  const variancePopulation = ss / n
  const varianceSample = n > 1 ? ss / (n - 1) : NaN
  return {
    count: n,
    sum,
    mean,
    median,
    modes: n === 1 ? [] : modes,
    modeCount,
    min: sorted[0],
    max: sorted[n - 1],
    range: sorted[n - 1] - sorted[0],
    variancePopulation,
    varianceSample,
    sdPopulation: Math.sqrt(variancePopulation),
    sdSample: Math.sqrt(varianceSample),
    geometricMean: xs.every((x) => x > 0) ? Math.exp(ksum(xs.map(Math.log)) / n) : NaN,
  }
}

/** Trung bình có trọng số; null nếu số lượng không khớp hoặc tổng trọng số = 0. */
export function weightedMean(values: number[], weights: number[]): number | null {
  if (values.length === 0 || values.length !== weights.length) return null
  const total = ksum(weights)
  if (total === 0) return null
  return ksum(values.map((v, i) => v * weights[i])) / total
}

// ───────────────────────── Phần trăm ─────────────────────────

export const percent = {
  /** X% của Y */
  of: (x: number, y: number) => (x / 100) * y,
  /** X là bao nhiêu % của Y */
  whatPercent: (x: number, y: number) => (x / y) * 100,
  /** % thay đổi từ A đến B */
  change: (a: number, b: number) => ((b - a) / Math.abs(a)) * 100,
  /** Tăng/giảm X đi P% */
  apply: (x: number, p: number) => x * (1 + p / 100),
  /** Giá trị gốc khi biết giá sau khi tăng/giảm P% */
  reverse: (final: number, p: number) => final / (1 + p / 100),
}

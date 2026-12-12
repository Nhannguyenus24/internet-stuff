import { randomFloat, shuffle } from './rng.ts'

/**
 * Mô phỏng một cuộc đua công bằng: thứ tự về đích được bốc ngẫu nhiên TRƯỚC (Fisher–Yates với crypto),
 * rồi mỗi tay đua nhận một "đường chạy" lượn lờ (tăng tốc, hụt hơi, vượt nhau) nhưng luôn về đích đúng thời điểm
 * của thứ hạng đó. Nhờ vậy kết quả đều tuyệt đối mà cuộc đua vẫn kịch tính.
 */

export interface Racer {
  index: number
  name: string
  /** Thời điểm về đích (ms tính từ lúc xuất phát) */
  finishMs: number
  /** Hạng chung cuộc (1 = nhất) */
  rank: number
  /** Tham số dao động riêng của tay đua */
  waves: { amp: number; freq: number; phase: number }[]
  /** Độ "bứt tốc" sớm/muộn: <1 xuất phát nhanh rồi chậm lại, >1 chậm rồi bứt lên */
  curve: number
}

export interface Race {
  racers: Racer[]
  durationMs: number
}

export function createRace(names: readonly string[], durationMs: number): Race {
  const n = names.length
  const order = shuffle(names.map((_, i) => i))
  // Người nhất về đích ở ~82% thời lượng, người bét đúng 100%; khoảng cách đều kèm chút nhiễu nhưng giữ đúng thứ tự.
  const raw = order.map((_, r) => (n === 1 ? 1 : 0.82 + (0.18 * r) / (n - 1)) + (randomFloat() - 0.5) * (0.12 / Math.max(n, 2)))
  for (let r = 1; r < raw.length; r++) raw[r] = Math.max(raw[r], raw[r - 1] + 0.002)
  const top = raw.at(-1)!
  const racers: Racer[] = order.map((idx, r) => ({
    index: idx,
    name: names[idx],
    rank: r + 1,
    finishMs: (raw[r] / top) * durationMs,
    waves: Array.from({ length: 3 }, (_, k) => ({
      amp: (0.05 + randomFloat() * 0.06) / (k + 1),
      freq: 0.6 + k * 0.9 + randomFloat() * 0.8,
      phase: randomFloat() * Math.PI * 2,
    })),
    curve: 0.75 + randomFloat() * 0.6,
  }))
  racers.sort((a, b) => a.index - b.index)
  return { racers, durationMs }
}

/** Quãng đường đã chạy (0…1) của một tay đua tại thời điểm `ms`. Không bao giờ lùi lại (xem `progressMonotonic`). */
export function rawProgress(r: Racer, ms: number): number {
  if (ms <= 0) return 0
  const u = Math.min(1, ms / r.finishMs)
  if (u >= 1) return 1
  const base = Math.pow(u, r.curve)
  // dao động bằng 0 ở vạch xuất phát và vạch đích
  const env = 4 * u * (1 - u)
  let wobble = 0
  for (const w of r.waves) wobble += w.amp * Math.sin(w.freq * Math.PI * 2 * u + w.phase)
  // chưa tới lượt về đích thì không chạm vạch (tránh trông như về trước người hạng trên)
  return Math.max(0, Math.min(0.975, base + wobble * env))
}

/** Bộ nhớ nhỏ để quãng đường chỉ tăng chứ không giảm giữa các khung hình. */
export function makeTracker(race: Race) {
  const best = new Float64Array(race.racers.length)
  return (ms: number) =>
    race.racers.map((r, i) => {
      const p = rawProgress(r, ms)
      if (p > best[i]) best[i] = p
      return best[i]
    })
}

/** Thứ hạng hiện tại: ai đã về đích xếp theo thời gian về, còn lại theo quãng đường. Trả về chỉ số tay đua. */
export function standings(race: Race, progress: readonly number[], ms: number): number[] {
  return race.racers
    .map((r, i) => ({ i, done: ms >= r.finishMs, finish: r.finishMs, p: progress[i] }))
    .sort((a, b) => {
      if (a.done && b.done) return a.finish - b.finish
      if (a.done !== b.done) return a.done ? -1 : 1
      return b.p - a.p
    })
    .map((x) => x.i)
}

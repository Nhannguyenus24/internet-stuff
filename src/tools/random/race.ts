import { randomFloat, randomInt, shuffle } from './rng.ts'

/**
 * Mô phỏng một cuộc đua công bằng: thứ tự về đích được bốc ngẫu nhiên TRƯỚC (Fisher–Yates với crypto),
 * rồi mỗi tay đua nhận một lịch chạy riêng: tăng tốc, hụt hơi, vượt nhau và dừng lại ở các chướng ngại
 * (đá, vũng nước, quýt, suối nước nóng). Thời gian dừng đã được tính vào lịch nên ai cũng về đích đúng
 * thời điểm của thứ hạng đã bốc — kết quả đều tuyệt đối mà cuộc đua vẫn kịch tính.
 */

export type ObstacleKind = 'rock' | 'puddle' | 'orange' | 'onsen'

export interface Obstacle {
  kind: ObstacleKind
  /** Vị trí trên đường đua (0…1) */
  x: number
  /** Thời điểm bắt đầu / kết thúc dừng ở chướng ngại này (ms) */
  startMs: number
  endMs: number
}

export interface Racer {
  index: number
  name: string
  /** Thời điểm về đích (ms tính từ lúc xuất phát) */
  finishMs: number
  /** Hạng chung cuộc (1 = nhất) */
  rank: number
  obstacles: Obstacle[]
  /** Quãng đường lấy mẫu đều mỗi SAMPLE_MS */
  samples: Float32Array
}

export interface Race {
  racers: Racer[]
  durationMs: number
}

export const SAMPLE_MS = 10

/** Thời gian dừng (ms) cho từng loại chướng ngại, ở cuộc đua 20 giây */
const STOP: Record<ObstacleKind, [number, number]> = {
  rock: [900, 1400],
  puddle: [600, 900],
  orange: [450, 650],
  onsen: [1600, 2300],
}

function pickKind(): ObstacleKind {
  const r = randomFloat()
  return r < 0.42 ? 'rock' : r < 0.72 ? 'puddle' : r < 0.9 ? 'orange' : 'onsen'
}

/** Quãng đường "nếu không vướng gì" theo tỉ lệ thời gian chạy u ∈ [0,1]: lượn lờ nhưng 0 ở đầu, 1 ở cuối. */
function makePace() {
  const curve = 0.75 + randomFloat() * 0.6
  const waves = Array.from({ length: 3 }, (_, k) => ({
    amp: (0.05 + randomFloat() * 0.06) / (k + 1),
    freq: 0.6 + k * 0.9 + randomFloat() * 0.8,
    phase: randomFloat() * Math.PI * 2,
  }))
  return (u: number) => {
    if (u <= 0) return 0
    if (u >= 1) return 1
    const env = 4 * u * (1 - u)
    let wobble = 0
    for (const w of waves) wobble += w.amp * Math.sin(w.freq * Math.PI * 2 * u + w.phase)
    // chưa tới lượt về đích thì không chạm vạch (tránh trông như về trước người hạng trên)
    return Math.max(0, Math.min(0.975, Math.pow(u, curve) + wobble * env))
  }
}

export function createRace(names: readonly string[], durationMs: number): Race {
  const n = names.length
  const order = shuffle(names.map((_, i) => i))
  // Người nhất về đích ở ~82% thời lượng, người bét đúng 100%; khoảng cách đều kèm chút nhiễu nhưng giữ đúng thứ tự.
  const raw = order.map((_, r) => (n === 1 ? 1 : 0.82 + (0.18 * r) / (n - 1)) + (randomFloat() - 0.5) * (0.12 / Math.max(n, 2)))
  for (let r = 1; r < raw.length; r++) raw[r] = Math.max(raw[r], raw[r - 1] + 0.002)
  const top = raw.at(-1)!
  const scale = Math.min(1.3, Math.max(0.45, durationMs / 20000))
  const maxObstacles = durationMs <= 6000 ? 1 : durationMs <= 12000 ? 2 : 3

  const racers: Racer[] = order.map((idx, r) => {
    const finishMs = Math.round((raw[r] / top) * durationMs)

    // chướng ngại: rải ngẫu nhiên, cách nhau đủ xa, không sát vạch xuất phát / đích
    const count = randomInt(1, maxObstacles)
    const xs: number[] = []
    for (let tries = 0; xs.length < count && tries < 50; tries++) {
      const x = 0.16 + randomFloat() * 0.72
      if (xs.every((y) => Math.abs(y - x) > 0.13)) xs.push(x)
    }
    xs.sort((a, b) => a - b)
    let obstacles = xs.map((x) => {
      const kind = pickKind()
      const [a, b] = STOP[kind]
      return { kind, x, dur: Math.round((a + randomFloat() * (b - a)) * scale) }
    })
    // tổng thời gian dừng không quá 35% thời gian chạy của người đó
    while (obstacles.reduce((s, o) => s + o.dur, 0) > finishMs * 0.35 && obstacles.length) {
      obstacles = obstacles.slice(0, -1)
    }

    const stopTotal = obstacles.reduce((s, o) => s + o.dur, 0)
    const moveMs = finishMs - stopTotal
    const pace = makePace()
    const samples = new Float32Array(Math.ceil(finishMs / SAMPLE_MS) + 2)
    const placed: Obstacle[] = []
    let real = 0
    let moving = 0
    let pos = 0
    let next = 0
    let stopUntil = -1
    let i = 0
    while (real < finishMs && i < samples.length) {
      if (real < stopUntil) {
        // đang dừng: đứng yên
      } else {
        moving += SAMPLE_MS
        const p = Math.max(pos, pace(moving / moveMs))
        const ob = obstacles[next]
        if (ob && p >= ob.x) {
          pos = ob.x
          placed.push({ kind: ob.kind, x: ob.x, startMs: real, endMs: real + ob.dur })
          stopUntil = real + ob.dur
          next++
        } else pos = p
      }
      samples[i++] = pos
      real += SAMPLE_MS
    }
    while (i < samples.length) samples[i++] = 1
    // chướng ngại chưa kịp chạm (hiếm) vẫn vẽ trên đường nhưng không dừng
    for (; next < obstacles.length; next++) {
      const ob = obstacles[next]
      placed.push({ kind: ob.kind, x: ob.x, startMs: Infinity, endMs: Infinity })
    }
    return { index: idx, name: names[idx], rank: r + 1, finishMs, obstacles: placed, samples }
  })
  racers.sort((a, b) => a.index - b.index)
  return { racers, durationMs }
}

/** Quãng đường (0…1) của một tay đua tại thời điểm `ms`. */
export function progressAt(r: Racer, ms: number): number {
  if (ms <= 0) return 0
  if (ms >= r.finishMs) return 1
  const f = ms / SAMPLE_MS
  const i = Math.floor(f)
  const a = r.samples[i] ?? 1
  const b = r.samples[i + 1] ?? 1
  return Math.min(ms >= r.finishMs ? 1 : 0.999, a + (b - a) * (f - i))
}

/** Chướng ngại đang làm tay đua dừng tại thời điểm `ms` (kèm tiến độ 0…1), nếu có. */
export function activeObstacle(r: Racer, ms: number): { ob: Obstacle; t: number } | null {
  for (const ob of r.obstacles) {
    if (ms >= ob.startMs && ms < ob.endMs) return { ob, t: (ms - ob.startMs) / (ob.endMs - ob.startMs) }
  }
  return null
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

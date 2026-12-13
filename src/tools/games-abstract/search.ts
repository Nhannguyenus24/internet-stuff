/** Phần dùng chung cho AI của các trò chơi: mức độ, hạn giờ tìm kiếm, chọn ngẫu nhiên. */

export type Level = 'easy' | 'medium' | 'hard'

export const LEVELS: Level[] = ['easy', 'medium', 'hard']

/** Ném ra khi hết giờ để thoát khỏi đệ quy; vòng lặp sâu dần giữ lại nước tốt nhất của độ sâu trước. */
export class Timeout extends Error {}

export class Clock {
  private readonly end: number
  private nodes = 0
  constructor(ms: number) {
    this.end = performance.now() + ms
  }
  /** Gọi ở mỗi nút; chỉ đọc đồng hồ mỗi 1024 nút cho nhẹ. */
  tick() {
    if ((++this.nodes & 1023) === 0 && performance.now() > this.end) throw new Timeout()
  }
  expired() {
    return performance.now() > this.end
  }
}

export function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]
}

/**
 * Chọn một nước trong danh sách đã chấm điểm theo kiểu "người mới chơi": thường chọn nước tốt,
 * đôi khi chọn nước kém hơn. `spread` càng lớn càng hay chọn sai.
 */
export function pickNoisy<T>(scored: { move: T; score: number }[], spread: number): T {
  let best = scored[0]
  let bestV = -Infinity
  for (const s of scored) {
    const v = s.score + (Math.random() - 0.5) * 2 * spread
    if (v > bestV) {
      bestV = v
      best = s
    }
  }
  return best.move
}

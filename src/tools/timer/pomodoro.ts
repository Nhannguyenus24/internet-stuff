export type Phase = 'work' | 'short' | 'long'

/** Chỉ phiên tập trung hết giờ mới tăng số phiên và có thể mở đầu một kỳ nghỉ dài. */
export function advancePomodoro(phase: Phase, done: number, every: number, finished: boolean): { next: Phase; done: number } {
  if (phase !== 'work') return { next: 'work', done }
  if (!finished) return { next: 'short', done }
  const completed = done + 1
  return { next: completed % every === 0 ? 'long' : 'short', done: completed }
}

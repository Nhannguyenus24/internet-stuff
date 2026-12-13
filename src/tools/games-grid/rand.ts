/** Ngẫu nhiên cho trò chơi (không cần an toàn mật mã). */

export const rint = (n: number): number => Math.floor(Math.random() * n)

export const pick = <T>(arr: readonly T[]): T => arr[rint(arr.length)]

/** Xáo trộn Fisher–Yates tại chỗ, trả về chính mảng đó. */
export function shuffleInPlace<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rint(i + 1)
    const x = a[i]
    a[i] = a[j]
    a[j] = x
  }
  return a
}

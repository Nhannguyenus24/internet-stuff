import type { NormRect } from './geom.ts'

/**
 * Tìm khung bao phần có nội dung trên ảnh trang (nền trắng). Một hàng/cột được tính là có nội dung khi số điểm ảnh
 * tối hơn `threshold` vượt `minFraction` chiều dài của nó — bỏ qua được vài chấm bẩn lẻ tẻ của bản scan.
 * Trả về null nếu trang trắng.
 */
export function contentBounds(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  threshold = 235,
  minFraction = 0.002,
): NormRect | null {
  const rows = new Uint32Array(height)
  const cols = new Uint32Array(width)
  for (let y = 0; y < height; y++) {
    let i = y * width * 4
    for (let x = 0; x < width; x++, i += 4) {
      // Độ sáng xấp xỉ (Rec. 601), coi điểm trong suốt là trắng
      const a = data[i + 3]
      if (a < 16) continue
      const lum = (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000
      if (lum < threshold) {
        rows[y]++
        cols[x]++
      }
    }
  }
  const rowMin = Math.max(1, Math.floor(width * minFraction))
  const colMin = Math.max(1, Math.floor(height * minFraction))
  let top = 0
  while (top < height && rows[top] < rowMin) top++
  if (top === height) return null
  let bottom = height - 1
  while (bottom > top && rows[bottom] < rowMin) bottom--
  let left = 0
  while (left < width && cols[left] < colMin) left++
  let right = width - 1
  while (right > left && cols[right] < colMin) right--
  if (left > right) return null
  return { x: left / width, y: top / height, w: (right + 1 - left) / width, h: (bottom + 1 - top) / height }
}

/** Nới khung ra mỗi bên `padX`/`padY` (tỉ lệ trang), không vượt ra ngoài trang. */
export function pad(r: NormRect, padX: number, padY: number): NormRect {
  const x0 = Math.max(0, r.x - padX)
  const y0 = Math.max(0, r.y - padY)
  const x1 = Math.min(1, r.x + r.w + padX)
  const y1 = Math.min(1, r.y + r.h + padY)
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

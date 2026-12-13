/**
 * So sánh hai ảnh trang cùng bề rộng theo từng điểm ảnh. Kết quả: ảnh trang B nhạt đi, chỗ khác nhau tô màu
 * (đỏ = có ở A nhưng mất/khác ở B, xanh = mới xuất hiện ở B), và tỉ lệ điểm ảnh khác.
 * Ảnh thấp hơn được coi như có nền trắng phía dưới.
 */
export function pixelDiff(
  a: { data: Uint8ClampedArray; width: number; height: number },
  b: { data: Uint8ClampedArray; width: number; height: number },
  threshold = 48,
): { data: Uint8ClampedArray<ArrayBuffer>; width: number; height: number; changed: number } {
  const width = Math.max(a.width, b.width)
  const height = Math.max(a.height, b.height)
  const out = new Uint8ClampedArray(width * height * 4)
  let changed = 0
  const px = (img: typeof a, x: number, y: number): [number, number, number] => {
    if (x >= img.width || y >= img.height) return [255, 255, 255]
    const i = (y * img.width + x) * 4
    return [img.data[i], img.data[i + 1], img.data[i + 2]]
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [ar, ag, ab] = px(a, x, y)
      const [br, bg, bb] = px(b, x, y)
      const o = (y * width + x) * 4
      const diff = Math.abs(ar - br) + Math.abs(ag - bg) + Math.abs(ab - bb)
      if (diff > threshold) {
        changed++
        // Tối hơn ở A → nội dung bị bỏ/đổi (đỏ); tối hơn ở B → nội dung mới (xanh lá)
        const lumA = ar * 0.299 + ag * 0.587 + ab * 0.114
        const lumB = br * 0.299 + bg * 0.587 + bb * 0.114
        if (lumA < lumB) {
          out[o] = 229
          out[o + 1] = 57
          out[o + 2] = 53
        } else {
          out[o] = 46
          out[o + 1] = 160
          out[o + 2] = 67
        }
      } else {
        // Phần giống nhau: xám nhạt để chỗ khác nổi bật
        const g = br * 0.299 + bg * 0.587 + bb * 0.114
        const v = 255 - (255 - g) * 0.3
        out[o] = out[o + 1] = out[o + 2] = v
      }
      out[o + 3] = 255
    }
  }
  return { data: out, width, height, changed }
}

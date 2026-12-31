/** Nền caro để thấy vùng trong suốt; dùng trong sx. */
export const checkerboard = {
  backgroundColor: '#fff',
  backgroundImage:
    'linear-gradient(45deg, #d4d4d4 25%, transparent 25%), linear-gradient(-45deg, #d4d4d4 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d4d4d4 75%), linear-gradient(-45deg, transparent 75%, #d4d4d4 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0',
} as const

export const isImageFile = (f: File) =>
  f.type.startsWith('image/') || /\.(jpe?g|png|webp|avif|gif|bmp|svg|ico)$/i.test(f.name)

export const baseName = (name: string) => name.replace(/\.[^.]+$/, '') || 'anh'

export function flipAxis(angle: number, visual: 'h' | 'v') {
  const sideways = angle === 90 || angle === 270
  return (visual === 'h') !== sideways ? 'flipH' : 'flipV'
}

import { useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Skeleton from '@mui/material/Skeleton'
import CloseIcon from '@mui/icons-material/Close'
import { clamp01, type NormRect } from './geom.ts'
import { t } from '../../i18n/index.ts'

type Handle = 'nw' | 'ne' | 'sw' | 'se'
type Mode = 'draw' | 'move' | Handle

interface Drag {
  mode: Mode
  index: number
  startX: number
  startY: number
  orig: NormRect
  bw: number
  bh: number
}

/** Kích thước tối thiểu (tỉ lệ trang) để tính là một khung — tránh khung sinh ra do bấm nhầm. */
const MIN = 0.006

const HANDLES: { id: Handle; left: string; top: string; cursor: string }[] = [
  { id: 'nw', left: '0%', top: '0%', cursor: 'nwse-resize' },
  { id: 'ne', left: '100%', top: '0%', cursor: 'nesw-resize' },
  { id: 'sw', left: '0%', top: '100%', cursor: 'nesw-resize' },
  { id: 'se', left: '100%', top: '100%', cursor: 'nwse-resize' },
]

function normalize(r: NormRect): NormRect {
  const x0 = clamp01(Math.min(r.x, r.x + r.w))
  const y0 = clamp01(Math.min(r.y, r.y + r.h))
  const x1 = clamp01(Math.max(r.x, r.x + r.w))
  const y1 = clamp01(Math.max(r.y, r.y + r.h))
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

/**
 * Ảnh trang + lớp vẽ khung (toạ độ chuẩn hoá 0..1). Kéo trên chỗ trống để vẽ khung mới, kéo khung để di chuyển,
 * kéo góc để đổi cỡ. `variant="crop"`: chỉ một khung, phần ngoài khung tối đi. `variant="redact"`: nhiều khung đen.
 */
export default function BoxEditor({
  url,
  aspect,
  rects,
  onChange,
  variant,
  drawEnabled = true,
  alt,
  extraRects,
}: {
  url?: string
  /** rộng / cao của trang hiển thị */
  aspect: number
  rects: NormRect[]
  onChange: (rects: NormRect[]) => void
  variant: 'crop' | 'redact'
  /** Tắt để cuộn trang được trên màn hình cảm ứng */
  drawEnabled?: boolean
  alt: string
  /** Khung chỉ để xem (vd vùng khớp khi tìm chữ), không sửa được */
  extraRects?: NormRect[]
}) {
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const single = variant === 'crop'

  const point = (e: ReactPointerEvent) => {
    const b = ref.current!.getBoundingClientRect()
    return { x: clamp01((e.clientX - b.left) / b.width), y: clamp01((e.clientY - b.top) / b.height), bw: b.width, bh: b.height }
  }

  const begin = (e: ReactPointerEvent, mode: Mode, index: number) => {
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    const p = point(e)
    let list = rects
    let i = index
    if (mode === 'draw') {
      const r = { x: p.x, y: p.y, w: 0, h: 0 }
      list = single ? [r] : [...rects, r]
      i = list.length - 1
      onChange(list)
    }
    setSelected(i)
    drag.current = { mode, index: i, startX: p.x, startY: p.y, orig: list[i], bw: p.bw, bh: p.bh }
  }

  const move = (e: ReactPointerEvent) => {
    const d = drag.current
    if (!d) return
    const p = point(e)
    const dx = p.x - d.startX
    const dy = p.y - d.startY
    const o = d.orig
    let r: NormRect
    switch (d.mode) {
      case 'draw':
        r = normalize({ x: d.startX, y: d.startY, w: dx, h: dy })
        break
      case 'move':
        r = {
          x: Math.min(Math.max(0, o.x + dx), 1 - o.w),
          y: Math.min(Math.max(0, o.y + dy), 1 - o.h),
          w: o.w,
          h: o.h,
        }
        break
      default: {
        const left = d.mode === 'nw' || d.mode === 'sw'
        const top = d.mode === 'nw' || d.mode === 'ne'
        const x0 = left ? o.x + dx : o.x
        const x1 = left ? o.x + o.w : o.x + o.w + dx
        const y0 = top ? o.y + dy : o.y
        const y1 = top ? o.y + o.h : o.y + o.h + dy
        r = normalize({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 })
      }
    }
    onChange(rects.map((x, i) => (i === d.index ? r : x)))
  }

  const end = () => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const r = rects[d.index]
    if (d.mode === 'draw' && r && (r.w < MIN || r.h < MIN)) {
      // bấm một cái mà không kéo: bỏ khung rỗng
      onChange(rects.filter((_, i) => i !== d.index))
      setSelected(null)
    }
  }

  const remove = (i: number) => {
    onChange(rects.filter((_, k) => k !== i))
    setSelected(null)
  }

  const onKeyDown = (e: KeyboardEvent, i: number) => {
    const step = e.shiftKey ? 0.02 : 0.002
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && !single) {
      e.preventDefault()
      remove(i)
    } else if (moves[e.key]) {
      e.preventDefault()
      const o = rects[i]
      const [dx, dy] = moves[e.key]
      const r = {
        ...o,
        x: Math.min(Math.max(0, o.x + dx), 1 - o.w),
        y: Math.min(Math.max(0, o.y + dy), 1 - o.h),
      }
      onChange(rects.map((x, k) => (k === i ? r : x)))
    }
  }

  const crop = single ? rects[0] : undefined

  return (
    <Box
      ref={ref}
      onPointerDown={(e) => drawEnabled && begin(e, 'draw', -1)}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      sx={{
        position: 'relative',
        width: '100%',
        aspectRatio: String(aspect),
        bgcolor: '#fff',
        boxShadow: 2,
        overflow: 'hidden',
        userSelect: 'none',
        cursor: drawEnabled ? 'crosshair' : 'default',
        touchAction: drawEnabled ? 'none' : 'auto',
      }}
    >
      {url ? (
        <Box
          component="img"
          src={url}
          alt={alt}
          draggable={false}
          sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
        />
      ) : (
        <Skeleton variant="rectangular" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      )}
      {crop && (
        // Làm tối phần bị cắt bỏ bằng bóng đổ cực lớn quanh khung
        <Box
          sx={{
            position: 'absolute',
            left: `${crop.x * 100}%`,
            top: `${crop.y * 100}%`,
            width: `${crop.w * 100}%`,
            height: `${crop.h * 100}%`,
            boxShadow: '0 0 0 9999px rgba(0,0,0,.45)',
            pointerEvents: 'none',
          }}
        />
      )}
      {extraRects?.map((r, i) => (
        <Box
          key={`x${i}`}
          sx={{
            position: 'absolute',
            left: `${r.x * 100}%`,
            top: `${r.y * 100}%`,
            width: `${r.w * 100}%`,
            height: `${r.h * 100}%`,
            bgcolor: 'rgba(0,0,0,.85)',
            outline: '1px dashed rgba(255,193,7,.9)',
            pointerEvents: 'none',
          }}
        />
      ))}
      {rects.map((r, i) => {
        const isSel = selected === i || single
        return (
          <Box
            key={i}
            role="button"
            tabIndex={0}
            aria-label={single ? t('Vùng giữ lại') : t('Vùng che {n}', { n: i + 1 })}
            onPointerDown={(e) => begin(e, 'move', i)}
            onFocus={() => setSelected(i)}
            onKeyDown={(e) => onKeyDown(e, i)}
            sx={{
              position: 'absolute',
              left: `${r.x * 100}%`,
              top: `${r.y * 100}%`,
              width: `${r.w * 100}%`,
              height: `${r.h * 100}%`,
              cursor: 'move',
              touchAction: 'none',
              bgcolor: single ? 'transparent' : 'rgba(0,0,0,.82)',
              outline: '2px solid',
              outlineColor: single ? '#fff' : isSel ? 'error.main' : 'rgba(255,255,255,.6)',
              boxShadow: single ? '0 0 0 1px rgba(0,0,0,.6)' : 'none',
              '&:focus-visible': { outline: '3px solid', outlineColor: 'primary.main' },
            }}
          >
            {isSel &&
              HANDLES.map((h) => (
                <Box
                  key={h.id}
                  onPointerDown={(e) => begin(e, h.id, i)}
                  sx={{
                    position: 'absolute',
                    left: h.left,
                    top: h.top,
                    width: 20,
                    height: 20,
                    ml: '-10px',
                    mt: '-10px',
                    borderRadius: '50%',
                    bgcolor: 'primary.main',
                    border: '3px solid #fff',
                    boxShadow: 2,
                    cursor: h.cursor,
                    touchAction: 'none',
                  }}
                />
              ))}
            {isSel && !single && (
              <IconButton
                size="small"
                aria-label={t('Xoá vùng che')}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => remove(i)}
                sx={{
                  position: 'absolute',
                  right: 4,
                  top: 4,
                  bgcolor: 'background.paper',
                  boxShadow: 1,
                  p: 0.25,
                  '&:hover': { bgcolor: 'background.paper' },
                }}
              >
                <CloseIcon sx={{ fontSize: 16 }} />
              </IconButton>
            )}
          </Box>
        )
      })}
    </Box>
  )
}

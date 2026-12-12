import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import Box from '@mui/material/Box'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { t } from '../../i18n/index.ts'
import { CHECK_PATH, cssFont, LINE_HEIGHT, measureText, type EditObject } from './objects.ts'
import type { PageInfo } from './usePages.ts'

/** Đối tượng giữ tỉ lệ khi kéo giãn? */
const keepsAspect = (o: EditObject) => o.kind === 'image' || o.kind === 'check' || o.kind === 'text'

const MIN = 6

function ObjectView({ o, zoom }: { o: EditObject; zoom: number }) {
  switch (o.kind) {
    case 'text':
      return (
        <Box
          sx={{
            font: cssFont(o.fontSize * zoom, o.bold),
            lineHeight: LINE_HEIGHT,
            color: o.color,
            whiteSpace: 'pre',
            pointerEvents: 'none',
          }}
        >
          {o.text}
        </Box>
      )
    case 'image':
      return (
        <Box
          component="img"
          src={o.url}
          alt=""
          draggable={false}
          sx={{ width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
        />
      )
    case 'rect':
      return (
        <Box
          sx={{
            width: '100%',
            height: '100%',
            bgcolor: o.fill ?? 'transparent',
            border: o.stroke ? `${o.strokeWidth * zoom}px solid ${o.stroke}` : 'none',
            boxSizing: 'border-box',
          }}
        />
      )
    case 'check':
      return (
        <Box component="svg" viewBox="0 0 1 1" preserveAspectRatio="none" sx={{ width: '100%', height: '100%', display: 'block' }}>
          <polyline
            points={CHECK_PATH.map((p) => p.join(',')).join(' ')}
            fill="none"
            stroke={o.color}
            strokeWidth={0.14 * Math.min(1, o.h / o.w)}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="none"
          />
        </Box>
      )
  }
}

interface Drag {
  id: string
  mode: 'move' | 'resize'
  startX: number
  startY: number
  orig: EditObject
  zoom: number
  pageW: number
  pageH: number
}

/**
 * Các trang PDF xếp dọc, phía trên là lớp đối tượng kéo/thả/giãn được.
 * Bấm vào chỗ trống trên trang → gọi `onPlace` (đang chọn công cụ thì tạo đối tượng mới).
 */
export default function PageEditor({
  pages,
  objects,
  onChange,
  selectedId,
  onSelect,
  onPlace,
  placing,
  placeHint,
}: {
  pages: PageInfo[]
  objects: EditObject[]
  onChange: (objects: EditObject[]) => void
  selectedId: string | null
  onSelect: (id: string | null) => void
  /** Toạ độ pt (gốc trên-trái của trang). Trả về đối tượng mới (cái đầu được chọn) hoặc null. */
  onPlace?: (page: number, x: number, y: number, pageW: number, pageH: number) => EditObject | EditObject[] | null
  /** Đang ở chế độ đặt đối tượng (đổi con trỏ, hiện gợi ý) */
  placing?: boolean
  placeHint?: string
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(800)
  const drag = useRef<Drag | null>(null)
  const objectsRef = useRef(objects)
  useLayoutEffect(() => {
    objectsRef.current = objects
  })

  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(200, Math.floor(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const update = (id: string, patch: Partial<EditObject>) =>
    onChange(objectsRef.current.map((o) => (o.id === id ? ({ ...o, ...patch } as EditObject) : o)))

  const startDrag = (e: ReactPointerEvent, o: EditObject, mode: Drag['mode'], zoom: number, page: PageInfo) => {
    e.stopPropagation()
    e.preventDefault()
    onSelect(o.id)
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { id: o.id, mode, startX: e.clientX, startY: e.clientY, orig: o, zoom, pageW: page.width, pageH: page.height }
  }

  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = (e.clientX - d.startX) / d.zoom
    const dy = (e.clientY - d.startY) / d.zoom
    const o = d.orig
    if (d.mode === 'move') {
      const x = Math.min(Math.max(o.x + dx, -o.w + MIN), d.pageW - MIN)
      const y = Math.min(Math.max(o.y + dy, -o.h + MIN), d.pageH - MIN)
      update(o.id, { x, y })
      return
    }
    let w = Math.max(MIN, o.w + dx)
    let h = Math.max(MIN, o.h + dy)
    if (keepsAspect(o)) {
      const k = Math.max(w / o.w, h / o.h)
      w = Math.max(MIN, o.w * k)
      h = (w / o.w) * o.h
    }
    if (o.kind === 'text') {
      const fontSize = Math.min(200, Math.max(4, Math.round(o.fontSize * (w / o.w) * 2) / 2))
      update(o.id, { fontSize, ...measureText(o.text, fontSize, o.bold) })
    } else update(o.id, { w, h })
  }

  const endDrag = () => {
    drag.current = null
  }

  const onKeyDown = (e: React.KeyboardEvent, o: EditObject) => {
    const step = e.shiftKey ? 10 : 1
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      onChange(objectsRef.current.filter((x) => x.id !== o.id))
      onSelect(null)
    } else if (moves[e.key]) {
      e.preventDefault()
      update(o.id, { x: o.x + moves[e.key][0], y: o.y + moves[e.key][1] })
    } else if (e.key === 'Escape') onSelect(null)
  }

  const colWidth = Math.min(width, 900)

  return (
    <Box ref={wrapRef} sx={{ width: '100%' }}>
      <Stack spacing={2} sx={{ alignItems: 'center' }}>
        {pages.map((page, index) => {
          const zoom = colWidth / page.width
          const h = page.height * zoom
          return (
            <Box key={index} sx={{ width: colWidth }}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                {t('Trang {n}', { n: index + 1 })}
              </Typography>
              <Box
                data-page={index}
                onPointerDown={(e) => {
                  if (e.button !== 0) return
                  const rect = e.currentTarget.getBoundingClientRect()
                  const x = (e.clientX - rect.left) / zoom
                  const y = (e.clientY - rect.top) / zoom
                  const placed = onPlace?.(index, x, y, page.width, page.height)
                  const created = placed ? [placed].flat() : []
                  if (created.length > 0) {
                    // Chặn mousedown mặc định: nếu không, trình duyệt kéo focus về trang và cướp mất ô nhập chữ vừa mở
                    e.preventDefault()
                    onChange([...objectsRef.current, ...created])
                    onSelect(created[0].id)
                  } else onSelect(null)
                }}
                sx={{
                  position: 'relative',
                  width: colWidth,
                  height: h,
                  bgcolor: '#fff',
                  boxShadow: 2,
                  overflow: 'hidden',
                  cursor: placing ? 'crosshair' : 'default',
                  userSelect: 'none',
                }}
              >
                {page.url ? (
                  <Box
                    component="img"
                    src={page.url}
                    alt={t('Trang {n}', { n: index + 1 })}
                    draggable={false}
                    sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
                  />
                ) : (
                  <Skeleton variant="rectangular" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
                )}
                {objects
                  .filter((o) => o.page === index)
                  .map((o) => {
                    const selected = o.id === selectedId
                    return (
                      <Box
                        key={o.id}
                        data-object={o.kind}
                        role="button"
                        tabIndex={0}
                        aria-label={o.kind === 'text' ? o.text : t('Đối tượng đã chèn')}
                        aria-pressed={selected}
                        onPointerDown={(e) => startDrag(e, o, 'move', zoom, page)}
                        onPointerMove={onPointerMove}
                        onPointerUp={endDrag}
                        onPointerCancel={endDrag}
                        onKeyDown={(e) => onKeyDown(e, o)}
                        onFocus={() => onSelect(o.id)}
                        sx={{
                          position: 'absolute',
                          left: o.x * zoom,
                          top: o.y * zoom,
                          width: o.w * zoom,
                          height: o.h * zoom,
                          cursor: 'move',
                          touchAction: 'none',
                          outline: selected ? '2px dashed' : '1px dashed transparent',
                          outlineColor: selected ? 'primary.main' : 'transparent',
                          outlineOffset: 2,
                          '&:hover': { outlineColor: selected ? 'primary.main' : 'rgba(27,95,168,.5)' },
                          '&:focus-visible': { outline: '3px solid', outlineColor: 'primary.main' },
                        }}
                      >
                        <ObjectView o={o} zoom={zoom} />
                        {selected && (
                          <Box
                            aria-label={t('Kéo để đổi kích thước')}
                            onPointerDown={(e) => startDrag(e, o, 'resize', zoom, page)}
                            onPointerMove={onPointerMove}
                            onPointerUp={endDrag}
                            onPointerCancel={endDrag}
                            sx={{
                              position: 'absolute',
                              right: -11,
                              bottom: -11,
                              width: 22,
                              height: 22,
                              borderRadius: '50%',
                              bgcolor: 'primary.main',
                              border: '3px solid #fff',
                              boxShadow: 2,
                              cursor: 'nwse-resize',
                              touchAction: 'none',
                            }}
                          />
                        )}
                      </Box>
                    )
                  })}
              </Box>
            </Box>
          )
        })}
      </Stack>
      {placing && placeHint && (
        <Box
          sx={{
            position: 'fixed',
            bottom: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            px: 2.5,
            py: 1.25,
            borderRadius: 6,
            boxShadow: 4,
            zIndex: 10,
            fontSize: '1rem',
            maxWidth: 'calc(100vw - 32px)',
            textAlign: 'center',
          }}
        >
          {placeHint}
        </Box>
      )}
    </Box>
  )
}

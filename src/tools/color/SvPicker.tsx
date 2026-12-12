import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import Box from '@mui/material/Box'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { hsvToRgb, toHex, type HSV } from './colorMath.ts'
import { CHECKER } from './Swatch.tsx'
import { t } from '../../i18n/index.ts'

export interface HSVA extends HSV {
  a: number
}

interface Props {
  value: HSVA
  onChange: (v: HSVA) => void
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

const trackSx = (background: string) => ({
  height: 14,
  py: 0,
  '& .MuiSlider-rail': { opacity: 1, background, height: 14, borderRadius: 7 },
  '& .MuiSlider-track': { display: 'none' },
  '& .MuiSlider-thumb': { width: 20, height: 20, bgcolor: '#fff', border: '2px solid rgba(0,0,0,.45)' },
})

/** Bảng chọn màu: ô bão hoà/độ sáng (HSV) + thanh sắc độ + thanh alpha. */
export default function SvPicker({ value, onChange }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const pure = toHex({ ...hsvToRgb({ h: value.h, s: 100, v: 100 }), a: 1 })
  const opaque = toHex({ ...hsvToRgb(value), a: 1 })

  const pick = (e: PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    onChange({
      ...value,
      s: clamp(((e.clientX - r.left) / r.width) * 100, 0, 100),
      v: clamp((1 - (e.clientY - r.top) / r.height) * 100, 0, 100),
    })
  }
  const onKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 1
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key]
    if (!d) return
    e.preventDefault()
    onChange({ ...value, s: clamp(value.s + d[0], 0, 100), v: clamp(value.v + d[1], 0, 100) })
  }

  return (
    <Stack spacing={2}>
      <Box
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label={t('Độ bão hoà và độ sáng (dùng phím mũi tên)')}
        aria-valuetext={t('Bão hoà {saturation}%, sáng {brightness}%', {
          saturation: Math.round(value.s),
          brightness: Math.round(value.v),
        })}
        aria-valuenow={Math.round(value.s)}
        onKeyDown={onKey}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          pick(e)
        }}
        onPointerMove={(e) => e.buttons === 1 && pick(e)}
        sx={{
          position: 'relative',
          height: { xs: 200, sm: 260 },
          borderRadius: 1,
          cursor: 'crosshair',
          touchAction: 'none',
          border: 1,
          borderColor: 'divider',
          background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${pure})`,
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            left: `${value.s}%`,
            top: `${100 - value.v}%`,
            width: 18,
            height: 18,
            transform: 'translate(-50%, -50%)',
            borderRadius: '50%',
            border: '2px solid #fff',
            boxShadow: '0 0 0 1px rgba(0,0,0,.6)',
            bgcolor: opaque,
            pointerEvents: 'none',
          }}
        />
      </Box>
      <Box>
        <Typography variant="caption" color="text.secondary" id="sv-hue">
          {t('Sắc độ: {degrees}°', { degrees: Math.round(value.h) })}
        </Typography>
        <Slider
          aria-labelledby="sv-hue"
          min={0}
          max={360}
          value={value.h}
          onChange={(_, h) => onChange({ ...value, h: h as number })}
          sx={trackSx('linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)')}
        />
      </Box>
      <Box>
        <Typography variant="caption" color="text.secondary" id="sv-alpha">
          {t('Độ đục (alpha): {percent}%', { percent: Math.round(value.a * 100) })}
        </Typography>
        <Slider
          aria-labelledby="sv-alpha"
          min={0}
          max={100}
          value={value.a * 100}
          onChange={(_, a) => onChange({ ...value, a: (a as number) / 100 })}
          sx={trackSx(`linear-gradient(to right, transparent, ${opaque}), ${CHECKER}`)}
        />
      </Box>
    </Stack>
  )
}

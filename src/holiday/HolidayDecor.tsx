import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { keyframes } from '@mui/material/styles'
import type { Holiday } from './holidays.ts'
import { garlandUri, motifUri } from './motifs.ts'

/** Trang trí thuần hình ảnh: không nhận chuột, trình đọc màn hình bỏ qua, không in ra giấy. */
const decorative = { pointerEvents: 'none', userSelect: 'none', '@media print': { display: 'none' } } as const

/** Dây treo ngay dưới thanh trên cùng, nằm trong khoảng đệm đầu trang nên không đẩy hay che nội dung. */
export function Garland({ holiday }: { holiday: Holiday }) {
  return (
    <Box
      aria-hidden
      data-holiday={holiday.id}
      sx={{
        ...decorative,
        position: 'absolute',
        insetInline: 0,
        top: '100%',
        height: { xs: 22, md: 36 },
        backgroundImage: `url("${garlandUri(holiday.garland)}")`,
        backgroundRepeat: 'repeat-x',
        backgroundSize: 'auto 100%',
      }}
    />
  )
}

/** Họa tiết nhỏ ở góc logo. */
export function LogoBadge({ holiday }: { holiday: Holiday }) {
  return (
    <Box
      component="img"
      src={motifUri(holiday.garland[0])}
      alt=""
      sx={{ ...decorative, position: 'absolute', width: 18, height: 18, top: -8, insetInlineEnd: -8 }}
    />
  )
}

const fall = keyframes`
  from { transform: translate(0, -2rem) rotate(0deg) }
  50% { transform: translate(1.2rem, 11rem) rotate(140deg) }
  to { transform: translate(-0.4rem, 24rem) rotate(300deg) }
`

/** Vị trí rải đều nhưng trông ngẫu nhiên; cố định để không nhảy khi vẽ lại. */
const FLAKES = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 61.8 + 4) % 97,
  size: 12 + ((i * 7) % 10),
  duration: 11 + ((i * 5) % 8),
  delay: -((i * 3.7) % 18),
  rest: 1 + ((i * 6.3) % 19),
}))

/** Họa tiết rơi sau phần đầu trang chủ, mờ dần xuống dưới. Máy bật "giảm chuyển động" thì đứng yên. */
export function Falling({ holiday }: { holiday: Holiday }) {
  return (
    <Box
      aria-hidden
      sx={{
        ...decorative,
        position: 'absolute',
        insetInline: 0,
        top: 0,
        height: '24rem',
        overflow: 'hidden',
        opacity: 0.55,
        maskImage: 'linear-gradient(#000 55%, transparent)',
      }}
    >
      {FLAKES.map((f, i) => (
        <Box
          key={i}
          component="img"
          src={motifUri(holiday.falling[i % holiday.falling.length])}
          alt=""
          style={{ left: `${f.left}%`, width: f.size, height: f.size, animationDuration: `${f.duration}s`, animationDelay: `${f.delay}s` }}
          sx={{
            position: 'absolute',
            top: 0,
            display: { xs: i < 8 ? 'block' : 'none', md: 'block' },
            animation: `${fall} linear infinite`,
            '@media (prefers-reduced-motion: reduce)': { animation: 'none', top: `${f.rest}rem` },
          }}
        />
      ))}
    </Box>
  )
}

/** Lời chúc ở đầu trang chủ. */
export function Greeting({ holiday, text }: { holiday: Holiday; text: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
      <Box component="img" src={motifUri(holiday.garland[0])} alt="" sx={{ width: 26, height: 26, flexShrink: 0 }} />
      <Typography sx={{ fontWeight: 600, color: 'secondary.main' }}>{text}</Typography>
    </Box>
  )
}

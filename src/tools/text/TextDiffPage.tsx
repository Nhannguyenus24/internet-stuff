import { useDeferredValue, useMemo, useState, type ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import SwapHorizIcon from '@mui/icons-material/SwapHoriz'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { MONO } from '../../theme.ts'
import { diffText, sideBySide, type DiffOptions, type DiffRow, type InlinePart, type SideRow } from './textDiff.ts'
import { Section } from './ui.tsx'
import { locale, t } from '../../i18n/index.ts'

type View = 'split' | 'unified'

const nf = new Intl.NumberFormat(locale())
/** Số dòng giống nhau giữ lại quanh mỗi chỗ thay đổi khi bật "chỉ hiện chỗ khác" */
const CONTEXT = 2

const SAMPLE_A = 'Danh sách mua sắm\n- Sữa tươi\n- Bánh mì\n- Trứng gà: 10 quả\n- Cà phê\n\nGhi chú: mua trước thứ Bảy.'
const SAMPLE_B = 'Danh sách mua sắm\n- Sữa tươi\n- Trứng gà: 12 quả\n- Cà phê sữa\n- Táo\n\nGhi chú: mua trước Chủ nhật.'

const COLORS = {
  delete: { bg: 'rgba(244, 67, 54, 0.12)', mark: 'rgba(244, 67, 54, 0.35)' },
  insert: { bg: 'rgba(76, 175, 80, 0.14)', mark: 'rgba(76, 175, 80, 0.4)' },
} as const

function Inline({ text, parts, kind }: { text: string; parts?: InlinePart[]; kind: 'delete' | 'insert' | 'equal' }) {
  if (!parts || kind === 'equal') return <>{text || ' '}</>
  return (
    <>
      {parts.map((p, i) =>
        p.changed ? (
          <Box key={i} component="span" sx={{ bgcolor: COLORS[kind].mark, borderRadius: 0.5 }}>
            {p.text}
          </Box>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  )
}

const cellSx = {
  fontFamily: MONO,
  fontSize: '0.875rem',
  lineHeight: 1.5,
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
  px: 1,
  minWidth: 0,
} as const

const numSx = {
  fontFamily: MONO,
  fontSize: '0.8125rem',
  color: 'text.secondary',
  textAlign: 'end',
  px: 1,
  userSelect: 'none',
  borderInlineEnd: 1,
  borderColor: 'divider',
} as const

/** Chỉ số những phần tử cần giữ khi ẩn dòng giống nhau (mỗi chỗ thay đổi kèm CONTEXT dòng hai bên). */
function visibleMask<T>(items: T[], changed: (x: T) => boolean, collapse: boolean): boolean[] {
  if (!collapse) return items.map(() => true)
  const keep = items.map(() => false)
  items.forEach((x, i) => {
    if (!changed(x)) return
    for (let k = Math.max(0, i - CONTEXT); k <= Math.min(items.length - 1, i + CONTEXT); k++) keep[k] = true
  })
  return keep
}

/** Chèn dòng "… n dòng giống nhau" vào chỗ các phần tử bị ẩn. */
function withGaps<T>(items: T[], keep: boolean[], render: (x: T, i: number) => ReactNode, gap: (n: number, i: number) => ReactNode) {
  const out: ReactNode[] = []
  let hidden = 0
  items.forEach((x, i) => {
    if (!keep[i]) {
      hidden++
      return
    }
    if (hidden) out.push(gap(hidden, i))
    hidden = 0
    out.push(render(x, i))
  })
  if (hidden) out.push(gap(hidden, items.length))
  return out
}

function GapRow({ n, cols }: { n: number; cols: string }) {
  return (
    <Box sx={{ gridColumn: cols, py: 0.5, px: 1, bgcolor: 'action.hover', color: 'text.secondary', fontSize: '0.8125rem', textAlign: 'center' }}>
      {t('… {n} dòng giống nhau', { n: nf.format(n) })}
    </Box>
  )
}

export default function TextDiffPage() {
  const [left, setLeft] = useState('')
  const [right, setRight] = useState('')
  const [o, setO] = useState<DiffOptions>({ ignoreWhitespace: false, ignoreCase: false })
  const [view, setView] = useState<View>('split')
  const [collapse, setCollapse] = useState(false)
  const dl = useDeferredValue(left)
  const dr = useDeferredValue(right)
  const result = useMemo(() => (dl || dr ? diffText(dl, dr, o) : null), [dl, dr, o])
  const side = useMemo(() => (result ? sideBySide(result.rows) : []), [result])
  const identical = result && result.added === 0 && result.removed === 0

  const renderSplit = () => {
    const keep = visibleMask(side, (r: SideRow) => r.left?.kind !== 'equal' || r.right?.kind !== 'equal', collapse)
    return (
      <Box sx={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto minmax(0, 1fr)', rowGap: 0 }}>
        {withGaps(
          side,
          keep,
          (r, i) => (
            <Box key={i} sx={{ display: 'contents' }}>
              <Box sx={{ ...numSx, bgcolor: r.left?.kind === 'delete' ? COLORS.delete.bg : undefined }}>{r.left?.n ?? ''}</Box>
              <Box sx={{ ...cellSx, bgcolor: r.left?.kind === 'delete' ? COLORS.delete.bg : r.left ? undefined : 'action.hover' }}>
                {r.left && <Inline text={r.left.text} parts={r.left.parts} kind={r.left.kind} />}
              </Box>
              <Box sx={{ ...numSx, borderInlineStart: 1, borderColor: 'divider', bgcolor: r.right?.kind === 'insert' ? COLORS.insert.bg : undefined }}>
                {r.right?.n ?? ''}
              </Box>
              <Box sx={{ ...cellSx, bgcolor: r.right?.kind === 'insert' ? COLORS.insert.bg : r.right ? undefined : 'action.hover' }}>
                {r.right && <Inline text={r.right.text} parts={r.right.parts} kind={r.right.kind} />}
              </Box>
            </Box>
          ),
          (n, i) => <GapRow key={`gap-${i}`} n={n} cols="1 / -1" />,
        )}
      </Box>
    )
  }

  const renderUnified = () => {
    const rows = result?.rows ?? []
    const keep = visibleMask(rows, (r: DiffRow) => r.kind !== 'equal', collapse)
    return (
      <Box sx={{ display: 'grid', gridTemplateColumns: 'auto auto auto minmax(0, 1fr)' }}>
        {withGaps(
          rows,
          keep,
          (r, i) => {
            const bg = r.kind === 'equal' ? undefined : COLORS[r.kind].bg
            return (
              <Box key={i} sx={{ display: 'contents' }}>
                <Box sx={{ ...numSx, bgcolor: bg }}>{r.kind !== 'insert' ? r.a + 1 : ''}</Box>
                <Box sx={{ ...numSx, bgcolor: bg }}>{r.kind !== 'delete' ? r.b + 1 : ''}</Box>
                <Box sx={{ ...cellSx, bgcolor: bg, fontWeight: 700, color: r.kind === 'delete' ? 'error.main' : 'success.main' }}>
                  {r.kind === 'delete' ? '−' : r.kind === 'insert' ? '+' : ' '}
                </Box>
                <Box sx={{ ...cellSx, bgcolor: bg }}>
                  <Inline text={r.text} parts={r.kind === 'equal' ? undefined : r.parts} kind={r.kind} />
                </Box>
              </Box>
            )
          },
          (n, i) => <GapRow key={`gap-${i}`} n={n} cols="1 / -1" />,
        )}
      </Box>
    )
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('So sánh văn bản')}
        description={t('Dán hai đoạn văn bản để thấy ngay dòng nào thêm, bớt, sửa — tô sáng đến từng từ.')}
      />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
        <CodeField
          label={t('Văn bản gốc')}
          value={left}
          onChange={setLeft}
          placeholder={t('Dán bản cũ vào đây…')}
          minRows={10}
          actions={
            <Button size="small" disabled={!left} onClick={() => setLeft('')}>
              {t('Xoá')}
            </Button>
          }
        />
        <CodeField
          label={t('Văn bản mới')}
          value={right}
          onChange={setRight}
          placeholder={t('Dán bản mới vào đây…')}
          minRows={10}
          actions={
            <Button size="small" disabled={!right} onClick={() => setRight('')}>
              {t('Xoá')}
            </Button>
          }
        />
      </Box>
      <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <Button
          variant="outlined"
          startIcon={<SwapHorizIcon />}
          disabled={!left && !right}
          onClick={() => {
            setLeft(right)
            setRight(left)
          }}
        >
          {t('Đổi chỗ')}
        </Button>
        <Button
          onClick={() => {
            setLeft(SAMPLE_A)
            setRight(SAMPLE_B)
          }}
        >
          {t('Dán mẫu')}
        </Button>
        <FormControlLabel
          control={<Checkbox checked={o.ignoreWhitespace} onChange={(e) => setO((s) => ({ ...s, ignoreWhitespace: e.target.checked }))} />}
          label={t('Bỏ qua khoảng trắng')}
        />
        <FormControlLabel
          control={<Checkbox checked={o.ignoreCase} onChange={(e) => setO((s) => ({ ...s, ignoreCase: e.target.checked }))} />}
          label={t('Không phân biệt hoa/thường')}
        />
        <FormControlLabel
          control={<Checkbox checked={collapse} onChange={(e) => setCollapse(e.target.checked)} />}
          label={t('Chỉ hiện chỗ khác')}
        />
      </Stack>

      {result && (
        <Section
          title={
            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <span>{t('Khác biệt')}</span>
              <Chip size="small" color="success" variant="outlined" label={`+${nf.format(result.added)}`} />
              <Chip size="small" color="error" variant="outlined" label={`−${nf.format(result.removed)}`} />
              <Chip size="small" variant="outlined" label={t('{n} dòng giống', { n: nf.format(result.unchanged) })} />
            </Stack>
          }
          action={
            <ToggleButtonGroup exclusive size="small" value={view} onChange={(_, v: View | null) => v && setView(v)}>
              <ToggleButton value="split">{t('Hai cột')}</ToggleButton>
              <ToggleButton value="unified">{t('Một cột')}</ToggleButton>
            </ToggleButtonGroup>
          }
        >
          {identical ? (
            <Alert severity="success">{t('Hai văn bản giống hệt nhau.')}</Alert>
          ) : (
            <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'auto', maxHeight: '70vh' }} dir="ltr">
              {view === 'split' ? renderSplit() : renderUnified()}
            </Box>
          )}
          {!identical && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              {t('Đỏ: bị xoá khỏi bản gốc · Xanh: được thêm vào bản mới · Phần tô đậm hơn là chữ thay đổi trong dòng.')}
            </Typography>
          )}
        </Section>
      )}
    </Stack>
  )
}

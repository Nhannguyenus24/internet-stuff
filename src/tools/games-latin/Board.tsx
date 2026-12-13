import { memo, type PointerEvent } from 'react'
import Box from '@mui/material/Box'
import { useTheme } from '@mui/material/styles'
import type { Puzzle } from './model.ts'
import type { Conflicts } from './rules.ts'

const S = 60
const INSET = 4.5

interface Props {
  puzzle: Puzzle
  values: number[]
  notes: number[]
  selected: number | null
  conflicts: Conflicts
  /** Ô điền sai so với đáp án (khi bật báo lỗi / bấm kiểm tra) */
  wrong: Set<number>
  onSelect: (cell: number) => void
  label: string
}

function opText(p: Puzzle, ci: number) {
  const cg = p.cages[ci]
  if (cg.op === '=' || p.hideOps || p.kind === 'killer') return String(cg.target)
  return `${cg.target}${cg.op === '-' ? '−' : cg.op}`
}

/** Bàn cờ SVG dùng chung: lưới, lồng, nhiệt kế, gợi ý quanh mép, số và ghi chú. */
function Board({ puzzle: p, values, notes, selected, conflicts, wrong, onSelect, label }: Props) {
  const theme = useTheme()
  const pal = (theme.vars ?? theme).palette
  const n = p.n
  const M = p.clues ? S * 0.85 : 3
  const W = n * S + 2 * M
  const N = n * n
  const x = (c: number) => M + c * S
  const y = (r: number) => M + r * S

  const cageOf = new Int32Array(N).fill(-1)
  p.cages.forEach((cg, i) => cg.cells.forEach((c) => (cageOf[c] = i)))
  const labelCell = new Map<number, number>()
  p.cages.forEach((cg, i) => labelCell.set(Math.min(...cg.cells), i))

  const box = p.box
  const boxOf = (i: number) => (box ? Math.floor(Math.floor(i / n) / box[1]) * 100 + Math.floor((i % n) / box[0]) : 0)
  const sel = selected ?? -1
  const selVal = sel >= 0 ? values[sel] : 0
  const isPeer = (i: number) =>
    sel >= 0 &&
    i !== sel &&
    (Math.floor(i / n) === Math.floor(sel / n) || i % n === sel % n || (box && boxOf(i) === boxOf(sel)) || (p.kind !== 'killer' && cageOf[i] >= 0 && cageOf[i] === cageOf[sel]))

  const onPointer = (e: PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const c = Math.floor(((e.clientX - rect.left) / rect.width) * n)
    const r = Math.floor(((e.clientY - rect.top) / rect.height) * n)
    if (r >= 0 && c >= 0 && r < n && c < n) onSelect(r * n + c)
  }

  // Đường biên lồng: Calcudoku vẽ nét đậm giữa các lồng; Killer vẽ nét đứt thụt vào trong ô
  const thick: string[] = []
  const thin: string[] = []
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const i = r * n + c
      if (c < n - 1) {
        const j = i + 1
        const bold = p.kind === 'calcudoku' ? cageOf[i] !== cageOf[j] : box ? boxOf(i) !== boxOf(j) : false
        ;(bold ? thick : thin).push(`M${x(c + 1)} ${y(r)}V${y(r + 1)}`)
      }
      if (r < n - 1) {
        const j = i + n
        const bold = p.kind === 'calcudoku' ? cageOf[i] !== cageOf[j] : box ? boxOf(i) !== boxOf(j) : false
        ;(bold ? thick : thin).push(`M${x(c)} ${y(r + 1)}H${x(c + 1)}`)
      }
    }

  const dashed: string[] = []
  if (p.kind === 'killer') {
    const inCage = (r: number, c: number, ci: number) => r >= 0 && c >= 0 && r < n && c < n && cageOf[r * n + c] === ci
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) {
        const ci = cageOf[r * n + c]
        const L = x(c)
        const R = x(c + 1)
        const T = y(r)
        const B = y(r + 1)
        const d = INSET
        // đầu mút một cạnh: thụt vào (góc lồi), nối thẳng (ô kề cùng lồng), hay vươn ra (góc lõm)
        const end = (sameSide: boolean, diag: boolean, base: number, sign: number) =>
          !sameSide ? base + sign * d : diag ? base - sign * d : base
        if (!inCage(r - 1, c, ci))
          dashed.push(`M${end(inCage(r, c - 1, ci), inCage(r - 1, c - 1, ci), L, 1)} ${T + d}H${end(inCage(r, c + 1, ci), inCage(r - 1, c + 1, ci), R, -1)}`)
        if (!inCage(r + 1, c, ci))
          dashed.push(`M${end(inCage(r, c - 1, ci), inCage(r + 1, c - 1, ci), L, 1)} ${B - d}H${end(inCage(r, c + 1, ci), inCage(r + 1, c + 1, ci), R, -1)}`)
        if (!inCage(r, c - 1, ci))
          dashed.push(`M${L + d} ${end(inCage(r - 1, c, ci), inCage(r - 1, c - 1, ci), T, 1)}V${end(inCage(r + 1, c, ci), inCage(r + 1, c - 1, ci), B, -1)}`)
        if (!inCage(r, c + 1, ci))
          dashed.push(`M${R - d} ${end(inCage(r - 1, c, ci), inCage(r - 1, c + 1, ci), T, 1)}V${end(inCage(r + 1, c, ci), inCage(r + 1, c + 1, ci), B, -1)}`)
      }
  }

  const mix = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, transparent)`
  const hasLabels = p.cages.length > 0
  const noteCols = n <= 4 ? 2 : 3
  const noteRows = Math.ceil(n / noteCols)
  const clueSide = (k: number) => Math.floor(k / n)

  return (
    <Box
      component="svg"
      viewBox={`0 0 ${W} ${W}`}
      role="grid"
      aria-label={label}
      sx={{
        display: 'block',
        width: '100%',
        maxWidth: { xs: '100%', md: p.clues ? 600 : 560 },
        mx: 'auto',
        touchAction: 'manipulation',
        userSelect: 'none',
        WebkitTapHighlightColor: 'transparent',
        '& text': { fontFamily: theme.typography.fontFamily, dominantBaseline: 'central', textAnchor: 'middle' },
      }}
    >
      <rect x={M} y={M} width={n * S} height={n * S} fill={pal.background.paper} />
      {Array.from({ length: N }, (_, i) => {
        const r = Math.floor(i / n)
        const c = i % n
        let fill: string | null = null
        if (isPeer(i)) fill = mix(pal.text.primary, 6)
        if (selVal && values[i] === selVal && i !== sel) fill = mix(pal.primary.main, 20)
        if (conflicts.cells.has(i) || wrong.has(i)) fill = mix(pal.error.main, 20)
        if (i === sel) fill = mix(pal.primary.main, 34)
        return fill ? <rect key={i} x={x(c)} y={y(r)} width={S} height={S} fill={fill} /> : null
      })}
      {p.thermos.map((th, ti) => {
        const pts = th.map((i) => `${x(i % n) + S / 2},${y(Math.floor(i / n)) + S / 2}`).join(' ')
        // tô cả nhóm một lớp mờ để chỗ bầu chồng lên ống không đậm hơn
        const color = pal.text.primary
        return (
          <g key={ti} opacity={0.2}>
            <polyline points={pts} fill="none" stroke={color} strokeWidth={S * 0.3} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={x(th[0] % n) + S / 2} cy={y(Math.floor(th[0] / n)) + S / 2} r={S * 0.38} fill={color} />
          </g>
        )
      })}
      {p.cages.map((cg, ci) =>
        conflicts.cages.has(ci)
          ? cg.cells.map((c) => (
              <rect key={`${ci}-${c}`} x={x(c % n) + 1} y={y(Math.floor(c / n)) + 1} width={S - 2} height={S - 2} fill={mix(pal.error.main, 12)} />
            ))
          : null,
      )}
      <path d={thin.join('')} stroke={mix(pal.text.primary, p.kind === 'calcudoku' ? 28 : 35)} strokeWidth={1} fill="none" />
      {dashed.length > 0 && (
        <path d={dashed.join('')} stroke={pal.text.secondary} strokeWidth={1.3} strokeDasharray="4 3" fill="none" />
      )}
      <path d={thick.join('')} stroke={pal.text.primary} strokeWidth={p.kind === 'calcudoku' ? 2.6 : 2.4} strokeLinecap="square" fill="none" />
      <rect x={M} y={M} width={n * S} height={n * S} fill="none" stroke={pal.text.primary} strokeWidth={3} />

      {[...labelCell].map(([cell, ci]) => {
        const lx = x(cell % n) + (p.kind === 'killer' ? 2.5 : 4)
        const ly = y(Math.floor(cell / n)) + (p.kind === 'killer' ? 2.5 : 3)
        const text = opText(p, ci)
        const fs = p.kind === 'killer' ? 12.5 : 13.5
        const bad = conflicts.cages.has(ci)
        return (
          <g key={`l${ci}`}>
            {p.kind === 'killer' && (
              <rect x={lx} y={ly} width={text.length * 7.6 + 3} height={fs + 3} fill={pal.background.paper} />
            )}
            <text
              x={lx + 1.5}
              y={ly + fs / 2 + 1.5}
              style={{ textAnchor: 'start' }}
              fontSize={fs}
              fontWeight={700}
              fill={bad ? pal.error.main : pal.text.primary}
            >
              {text}
            </text>
          </g>
        )
      })}

      {Array.from({ length: N }, (_, i) => {
        const r = Math.floor(i / n)
        const c = i % n
        const v = values[i]
        const cx = x(c) + S / 2
        const cy = y(r) + S / 2
        if (v) {
          const given = !!p.givens[i]
          const bad = conflicts.cells.has(i) || wrong.has(i)
          return (
            <text
              key={`v${i}`}
              x={cx}
              y={cy + (hasLabels ? 3 : 1)}
              fontSize={S * 0.55}
              fontWeight={given ? 800 : 600}
              fill={bad && !given ? pal.error.main : given ? pal.text.primary : pal.primary.main}
            >
              {v}
            </text>
          )
        }
        const mask = notes[i]
        if (!mask) return null
        const top = hasLabels ? y(r) + S * 0.3 : y(r) + S * 0.08
        const h = (y(r + 1) - S * 0.06 - top) / noteRows
        const w = (S * 0.84) / noteCols
        const out = []
        for (let k = 1; k <= n; k++)
          if (mask & (1 << k)) {
            const col = (k - 1) % noteCols
            const row = Math.floor((k - 1) / noteCols)
            out.push(
              <text key={k} x={x(c) + S * 0.08 + w * (col + 0.5)} y={top + h * (row + 0.5)} fontSize={Math.min(h, w) * 0.85} fill={pal.text.secondary}>
                {k}
              </text>,
            )
          }
        return <g key={`n${i}`}>{out}</g>
      })}

      {p.clues?.map((clue, k) => {
        if (!clue) return null
        const side = clueSide(k)
        const i = k % n
        const pos =
          side === 0
            ? [x(i) + S / 2, M / 2]
            : side === 1
              ? [W - M / 2, y(i) + S / 2]
              : side === 2
                ? [x(i) + S / 2, W - M / 2]
                : [M / 2, y(i) + S / 2]
        return (
          <text key={`c${k}`} x={pos[0]} y={pos[1]} fontSize={S * 0.48} fontWeight={700} fill={conflicts.clues.has(k) ? pal.error.main : pal.text.primary}>
            {clue}
          </text>
        )
      })}

      <rect x={M} y={M} width={n * S} height={n * S} fill="transparent" style={{ cursor: 'pointer' }} onPointerDown={onPointer} />
    </Box>
  )
}

export default memo(Board)

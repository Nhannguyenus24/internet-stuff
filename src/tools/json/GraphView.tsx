import { useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { MONO } from './helpers.ts'
import { t } from '../../i18n/index.ts'

/** Giới hạn để sơ đồ còn đọc được và trình duyệt còn mượt */
const MAX_NODES = 400
const MAX_CHILDREN = 20
const LABEL_CHARS = 24

interface GNode {
  id: string
  label: string
  kind: 'obj' | 'arr' | 'leaf' | 'more'
  /** Có con để mở/đóng */
  expandable: boolean
  open: boolean
  depth: number
  row: number
  children: GNode[]
}

const isContainer = (v: unknown): v is unknown[] | Record<string, unknown> => typeof v === 'object' && v !== null
const clip = (s: string) => (s.length > LABEL_CHARS ? `${s.slice(0, LABEL_CHARS - 1)}…` : s)

function build(root: unknown, opened: ReadonlySet<string>, closed: ReadonlySet<string>) {
  let count = 0
  let row = 0
  let capped = false
  let maxDepth = 0

  const make = (name: string, value: unknown, id: string, depth: number): GNode => {
    count++
    if (depth > maxDepth) maxDepth = depth
    if (!isContainer(value)) {
      const text = typeof value === 'string' ? JSON.stringify(value) : String(value)
      return { id, label: clip(`${name}: ${text}`), kind: 'leaf', expandable: false, open: false, depth, row: row++, children: [] }
    }
    const isArr = Array.isArray(value)
    const keys = isArr ? null : Object.keys(value)
    const n = isArr ? value.length : keys!.length
    const node: GNode = {
      id,
      label: clip(name) + (isArr ? ` [${n}]` : ` {${n}}`),
      kind: isArr ? 'arr' : 'obj',
      expandable: n > 0,
      open: false,
      depth,
      row: 0,
      children: [],
    }
    // Mặc định mở 2 tầng đầu; người dùng bấm để mở/đóng thêm
    const wantOpen = n > 0 && !closed.has(id) && (depth < 2 || opened.has(id))
    if (wantOpen && count + Math.min(n, MAX_CHILDREN) > MAX_NODES) capped = true
    if (wantOpen && count + Math.min(n, MAX_CHILDREN) <= MAX_NODES) {
      node.open = true
      const shown = Math.min(n, MAX_CHILDREN)
      for (let i = 0; i < shown; i++) {
        const k = keys ? keys[i] : String(i)
        const child = keys ? (value as Record<string, unknown>)[k] : (value as unknown[])[i]
        node.children.push(make(k, child, `${id}/${i}`, depth + 1))
      }
      if (n > shown) {
        count++
        if (depth + 1 > maxDepth) maxDepth = depth + 1
        node.children.push({
          id: `${id}/more`,
          label: t('+ {count} mục nữa', { count: n - shown }),
          kind: 'more',
          expandable: false,
          open: false,
          depth: depth + 1,
          row: row++,
          children: [],
        })
      }
      node.row = (node.children[0].row + node.children[node.children.length - 1].row) / 2
    } else {
      node.row = row++
    }
    return node
  }

  const tree = make('$', root, 'r', 0)
  const nodes: GNode[] = []
  const edges: [GNode, GNode][] = []
  const walk = (nd: GNode) => {
    nodes.push(nd)
    for (const c of nd.children) {
      edges.push([nd, c])
      walk(c)
    }
  }
  walk(tree)
  return { nodes, edges, rows: row, maxDepth, capped }
}

export default function GraphView({ value }: { value: unknown }) {
  const [state, setState] = useState<{ of: unknown; opened: ReadonlySet<string>; closed: ReadonlySet<string> }>({
    of: value,
    opened: new Set(),
    closed: new Set(),
  })
  const cur = state.of === value ? state : { of: value, opened: new Set<string>(), closed: new Set<string>() }
  const g = useMemo(() => build(value, cur.opened, cur.closed), [value, cur.opened, cur.closed])

  // Kích thước theo rem để chữ không tràn khỏi ô khi người dùng tăng cỡ chữ toàn app
  const scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1
  const W = 250 * scale
  const H = 32 * scale
  const GAP_X = 56 * scale
  const GAP_Y = 10 * scale
  const x = (n: GNode) => n.depth * (W + GAP_X) + 8
  const y = (n: GNode) => n.row * (H + GAP_Y) + 8

  const toggle = (n: GNode) => {
    const opened = new Set(cur.opened)
    const closed = new Set(cur.closed)
    if (n.open) {
      opened.delete(n.id)
      closed.add(n.id)
    } else {
      closed.delete(n.id)
      opened.add(n.id)
    }
    setState({ of: value, opened, closed })
  }

  return (
    <Stack sx={{ height: '100%', minHeight: 0 }}>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ px: 1.5, py: 1, borderBottom: 1, borderColor: 'divider' }}
      >
        {g.capped
          ? t('Sơ đồ chỉ vẽ tối đa {max} ô — hãy đóng bớt nhánh khác trước khi mở thêm.', { max: MAX_NODES })
          : t('Bấm vào ô đối tượng/mảng để mở hoặc đóng nhánh. Mỗi nhánh hiện tối đa {max} mục.', { max: MAX_CHILDREN })}
      </Typography>
      <Box sx={{ flexGrow: 1, minHeight: 0, overflow: 'auto' }}>
        <Box
          component="svg"
          role="img"
          aria-label={t('Sơ đồ cấu trúc JSON')}
          width={(g.maxDepth + 1) * (W + GAP_X) + 16}
          height={g.rows * (H + GAP_Y) + 16}
          sx={(theme) => ({
            display: 'block',
            fontFamily: MONO,
            fontSize: '0.9375rem',
            '& path': { fill: 'none', stroke: (theme.vars ?? theme).palette.text.disabled, strokeWidth: 1.5 },
            '& rect': { fill: (theme.vars ?? theme).palette.background.default, stroke: (theme.vars ?? theme).palette.divider, strokeWidth: 1.5 },
            '& text': { fill: (theme.vars ?? theme).palette.text.primary, dominantBaseline: 'central' },
            '& .obj rect': { stroke: (theme.vars ?? theme).palette.primary.main, strokeWidth: 2 },
            '& .arr rect': { stroke: (theme.vars ?? theme).palette.secondary.main, strokeWidth: 2 },
            '& .more text': { fill: (theme.vars ?? theme).palette.text.secondary, fontStyle: 'italic' },
            '& .toggle': { cursor: 'pointer' },
            '& .toggle:hover rect, & .toggle:focus-visible rect': { fill: (theme.vars ?? theme).palette.action.hover },
            '& .toggle:focus-visible': { outline: 'none' },
            '& .toggle:focus-visible rect': { strokeWidth: 3.5 },
            '& .mark': { fill: (theme.vars ?? theme).palette.text.secondary, fontWeight: 700 },
          })}
        >
          {g.edges.map(([a, b]) => {
            const x1 = x(a) + W
            const y1 = y(a) + H / 2
            const x2 = x(b)
            const y2 = y(b) + H / 2
            const mid = (x1 + x2) / 2
            return <path key={b.id} d={`M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`} />
          })}
          {g.nodes.map((n) => {
            const interactive = n.expandable
            return (
              <g
                key={n.id}
                className={`${n.kind}${interactive ? ' toggle' : ''}`}
                transform={`translate(${x(n)},${y(n)})`}
                {...(interactive
                  ? {
                      role: 'button',
                      tabIndex: 0,
                      'aria-expanded': n.open,
                      'aria-label': n.open ? t('{label} — đóng nhánh', { label: n.label }) : t('{label} — mở nhánh', { label: n.label }),
                      onClick: () => toggle(n),
                      onKeyDown: (e: React.KeyboardEvent) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          toggle(n)
                        }
                      },
                    }
                  : {})}
              >
                <rect width={W} height={H} rx={6 * scale} />
                <text x={10 * scale} y={H / 2}>
                  {n.label}
                </text>
                {interactive && (
                  <text className="mark" x={W - 18 * scale} y={H / 2}>
                    {n.open ? '−' : '+'}
                  </text>
                )}
              </g>
            )
          })}
        </Box>
      </Box>
    </Stack>
  )
}

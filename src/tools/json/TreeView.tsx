import { memo, useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { MONO } from './helpers.ts'
import { t } from '../../i18n/index.ts'

const PAGE = 100
/** Số nút tối đa mở cùng lúc khi bấm "Mở hết" — nhiều hơn nữa trình duyệt sẽ đơ */
const EXPAND_CAP = 1500
const IMAGE_URL = /^https?:\/\/[^\s"'<>]+\.(?:png|jpe?g|gif|webp|avif|svg|bmp|ico)(?:[?#][^\s"'<>]*)?$/i

type Container = unknown[] | Record<string, unknown>

const isContainer = (v: unknown): v is Container => typeof v === 'object' && v !== null
const childPath = (path: string, key: string | number) =>
  typeof key === 'number' ? `${path}[${key}]` : /^[A-Za-z_$][\w$]*$/.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`
const size = (v: Container) => (Array.isArray(v) ? v.length : Object.keys(v).length)

function Leaf({ value }: { value: unknown }) {
  if (typeof value === 'string') {
    const shown = value.length > 400 ? `${value.slice(0, 400)}…` : value
    const text = (
      <Box component="span" sx={{ color: 'success.main', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
        {JSON.stringify(shown)}
      </Box>
    )
    if (value.length < 2000 && IMAGE_URL.test(value)) {
      return (
        <Tooltip
          placement="right"
          title={
            <Box
              component="img"
              src={value}
              alt={t('Xem trước ảnh')}
              loading="lazy"
              referrerPolicy="no-referrer"
              sx={{ display: 'block', maxWidth: 240, maxHeight: 200 }}
            />
          }
        >
          <Box component="span" tabIndex={0} sx={{ textDecoration: 'underline dotted', cursor: 'zoom-in' }}>
            {text}
          </Box>
        </Tooltip>
      )
    }
    return text
  }
  if (typeof value === 'number') return <Box component="span" sx={{ color: 'primary.main' }}>{String(value)}</Box>
  if (typeof value === 'boolean') return <Box component="span" sx={{ color: 'secondary.main', fontWeight: 600 }}>{String(value)}</Box>
  return <Box component="span" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>null</Box>
}

interface NodeProps {
  name: string | number | null
  value: unknown
  path: string
  depth: number
  expanded: ReadonlySet<string>
  onToggle: (path: string) => void
  onCopy: (path: string) => void
}

const TreeNode = memo(function TreeNode({ name, value, path, depth, expanded, onToggle, onCopy }: NodeProps) {
  const [limit, setLimit] = useState(PAGE)
  const container = isContainer(value)
  const open = container && expanded.has(path)
  const count = container ? size(value) : 0

  const keyLabel = name === null ? '$' : typeof name === 'number' ? String(name) : JSON.stringify(name)
  let children: [string | number, unknown][] = []
  if (open) {
    children = Array.isArray(value)
      ? value.slice(0, limit).map((v, i) => [i, v])
      : Object.keys(value as Record<string, unknown>)
          .slice(0, limit)
          .map((k) => [k, (value as Record<string, unknown>)[k]])
  }

  return (
    <Box role="treeitem" aria-expanded={container ? open : undefined} aria-label={`${keyLabel}`}>
      <Stack direction="row" sx={{ alignItems: 'flex-start', pl: `${depth * 1.25}rem`, minHeight: '2.125rem' }}>
        {container && count > 0 ? (
          <ButtonBase
            onClick={() => onToggle(path)}
            aria-label={open ? t('Thu gọn {name}', { name: keyLabel }) : t('Mở {name}', { name: keyLabel })}
            sx={{ width: '2.125rem', height: '2.125rem', flexShrink: 0, borderRadius: 1, color: 'text.secondary' }}
          >
            {open ? <ExpandMoreIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />}
          </ButtonBase>
        ) : (
          <Box sx={{ width: '2.125rem', flexShrink: 0 }} />
        )}
        <Box sx={{ py: '0.3rem', minWidth: 0 }}>
          <ButtonBase
            onClick={() => onCopy(path)}
            title={t('Chép đường dẫn {path}', { path })}
            sx={{
              font: 'inherit',
              fontWeight: 600,
              color: typeof name === 'number' ? 'text.secondary' : 'text.primary',
              borderRadius: 0.5,
              px: 0.25,
              verticalAlign: 'baseline',
              '&:hover': { bgcolor: 'action.hover' },
            }}
          >
            {keyLabel}
          </ButtonBase>
          <Box component="span" sx={{ color: 'text.secondary' }}>
            {': '}
          </Box>
          {container ? (
            <Box component="span" sx={{ color: 'text.secondary' }}>
              {Array.isArray(value) ? t('[ {count} phần tử ]', { count }) : t('{ {count} khoá }', { count })}
            </Box>
          ) : (
            <Leaf value={value} />
          )}
        </Box>
      </Stack>
      {open && (
        <Box role="group">
          {children.map(([k, v]) => (
            <TreeNode
              key={k}
              name={k}
              value={v}
              path={childPath(path, k)}
              depth={depth + 1}
              expanded={expanded}
              onToggle={onToggle}
              onCopy={onCopy}
            />
          ))}
          {count > limit && (
            <Box sx={{ pl: `${(depth + 1) * 1.25 + 2.125}rem`, py: 0.5 }}>
              <Button size="small" variant="outlined" onClick={() => setLimit((l) => l + PAGE * 5)}>
                {t('Hiện thêm {more} (còn {left})', { more: Math.min(PAGE * 5, count - limit), left: count - limit })}
              </Button>
            </Box>
          )}
        </Box>
      )}
    </Box>
  )
})

/** Mở lần lượt theo chiều rộng, dừng khi đủ EXPAND_CAP nút. */
function expandAll(root: unknown): { paths: Set<string>; capped: boolean } {
  const paths = new Set<string>()
  const queue: [unknown, string][] = [[root, '$']]
  let visible = 1
  let capped = false
  for (let head = 0; head < queue.length; head++) {
    const [v, path] = queue[head]
    if (!isContainer(v)) continue
    const n = size(v)
    if (n === 0) continue
    if (visible + Math.min(n, PAGE) > EXPAND_CAP) {
      capped = true
      continue
    }
    paths.add(path)
    visible += Math.min(n, PAGE)
    const keys = Array.isArray(v) ? null : Object.keys(v)
    for (let i = 0; i < Math.min(n, PAGE); i++) {
      const k = keys ? keys[i] : i
      const child = keys ? (v as Record<string, unknown>)[keys[i]] : (v as unknown[])[i]
      if (isContainer(child)) queue.push([child, childPath(path, k)])
    }
  }
  return { paths, capped }
}

export default function TreeView({ value }: { value: unknown }) {
  const initial = useMemo(() => new Set(['$']), [])
  const [state, setState] = useState<{ of: unknown; expanded: ReadonlySet<string>; capped: boolean }>({
    of: value,
    expanded: initial,
    capped: false,
  })
  const [copied, setCopied] = useState('')
  // Tài liệu đổi → quay về trạng thái chỉ mở gốc
  const current = state.of === value ? state : { of: value, expanded: initial, capped: false }

  const toggle = (path: string) => {
    const next = new Set(current.expanded)
    if (!next.delete(path)) next.add(path)
    setState({ of: value, expanded: next, capped: false })
  }
  const copy = async (path: string) => {
    try {
      await navigator.clipboard.writeText(path)
      setCopied(path)
    } catch {
      setCopied('')
    }
  }

  return (
    <Stack sx={{ height: '100%', minHeight: 0 }}>
      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        sx={{ alignItems: 'center', flexWrap: 'wrap', px: 1, py: 0.5, borderBottom: 1, borderColor: 'divider' }}
      >
        <Button
          size="small"
          onClick={() => {
            const r = expandAll(value)
            setState({ of: value, expanded: r.paths, capped: r.capped })
          }}
        >
          {t('Mở hết')}
        </Button>
        <Button size="small" onClick={() => setState({ of: value, expanded: new Set(), capped: false })}>
          {t('Thu gọn hết')}
        </Button>
        <Typography variant="body2" color="text.secondary" aria-live="polite" sx={{ overflowWrap: 'anywhere', minWidth: 0 }}>
          {current.capped
            ? t('Tài liệu lớn: chỉ mở tới khoảng {count} dòng, các nhánh còn lại bấm để mở.', { count: EXPAND_CAP })
            : copied
              ? t('Đã chép đường dẫn: {path}', { path: copied })
              : t('Bấm tên khoá để chép đường dẫn.')}
        </Typography>
      </Stack>
      <Box
        role="tree"
        aria-label={t('Cây JSON')}
        sx={{ flexGrow: 1, minHeight: 0, overflow: 'auto', p: 1, fontFamily: MONO, fontSize: '0.9375rem', lineHeight: 1.5 }}
      >
        <TreeNode name={null} value={value} path="$" depth={0} expanded={current.expanded} onToggle={toggle} onCopy={copy} />
      </Box>
    </Stack>
  )
}

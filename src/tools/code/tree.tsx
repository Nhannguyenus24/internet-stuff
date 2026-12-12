import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown'
import ArrowRightIcon from '@mui/icons-material/ArrowRight'
import type { TreeNode } from './treeData.ts'
import { MONO } from './util.ts'
import { t } from '../../i18n/index.ts'

export type ExpandMode = 'default' | 'all' | 'none'

const PAGE = 200

const COLORS = {
  name: 'primary.main',
  attr: 'secondary.main',
  string: 'success.main',
  number: 'info.main',
  keyword: 'warning.main',
  muted: 'text.secondary',
} as const

function Leaf({ node }: { node: TreeNode }) {
  switch (node.kind) {
    case 'text':
      return <Box component="span" sx={{ whiteSpace: 'pre-wrap' }}>{node.value}</Box>
    case 'string':
      return <Box component="span" sx={{ color: COLORS.string, whiteSpace: 'pre-wrap' }}>"{node.value}"</Box>
    case 'number':
      return <Box component="span" sx={{ color: COLORS.number }}>{node.value}</Box>
    case 'boolean':
    case 'null':
      return <Box component="span" sx={{ color: COLORS.keyword }}>{node.value}</Box>
    case 'comment':
      return <Box component="span" sx={{ color: COLORS.muted, fontStyle: 'italic', whiteSpace: 'pre-wrap' }}>{`<!--${node.value}-->`}</Box>
    case 'cdata':
      return <Box component="span" sx={{ color: COLORS.muted, whiteSpace: 'pre-wrap' }}>{`<![CDATA[${node.value}]]>`}</Box>
    case 'pi':
      return <Box component="span" sx={{ color: COLORS.muted }}>{`<?${node.value}?>`}</Box>
    default:
      return null
  }
}

function Label({ node, count }: { node: TreeNode; count: number }) {
  if (node.kind === 'element') {
    return (
      <span>
        <Box component="span" sx={{ color: COLORS.name, fontWeight: 700 }}>{`<${node.name}`}</Box>
        {node.attrs?.map(([k, v]) => (
          <span key={k}>
            {' '}
            <Box component="span" sx={{ color: COLORS.attr }}>{k}</Box>=
            <Box component="span" sx={{ color: COLORS.string }}>"{v}"</Box>
          </span>
        ))}
        <Box component="span" sx={{ color: COLORS.name, fontWeight: 700 }}>{count === 0 ? ' />' : '>'}</Box>
      </span>
    )
  }
  return (
    <span>
      {node.name !== undefined && (
        <>
          <Box component="span" sx={{ color: COLORS.name, fontWeight: 700 }}>{node.name}</Box>
          {': '}
        </>
      )}
      {(node.kind === 'object' || node.kind === 'array') && (
        <Box component="span" sx={{ color: COLORS.muted }}>
          {node.kind === 'array' ? t('[ {count} phần tử ]', { count }) : t('{ {count} khoá }', { count })}
        </Box>
      )}
    </span>
  )
}

function Row({ node, depth, mode }: { node: TreeNode; depth: number; mode: ExpandMode }) {
  const children = node.children ?? []
  const isBranch = node.kind === 'element' || node.kind === 'object' || node.kind === 'array'
  const [open, setOpen] = useState(mode === 'all' || (mode === 'default' && depth < 2))
  const [shown, setShown] = useState(PAGE)

  if (!isBranch) {
    return (
      <Box sx={{ pl: 3.5, py: 0.25, overflowWrap: 'anywhere' }}>
        {node.name !== undefined && (
          <>
            <Box component="span" sx={{ color: COLORS.name, fontWeight: 700 }}>{node.name}</Box>
            {': '}
          </>
        )}
        <Leaf node={node} />
      </Box>
    )
  }

  // Phần tử XML chỉ chứa một đoạn văn bản: hiện gọn trên một dòng
  const inlineText =
    node.kind === 'element' && children.length === 1 && children[0].kind === 'text' && (children[0].value?.length ?? 0) <= 120
      ? children[0].value
      : undefined

  if (children.length === 0 || inlineText !== undefined) {
    return (
      <Box sx={{ pl: 3.5, py: 0.25, overflowWrap: 'anywhere' }}>
        <Label node={node} count={inlineText !== undefined ? 1 : 0} />
        {inlineText !== undefined && (
          <>
            {inlineText}
            <Box component="span" sx={{ color: COLORS.name, fontWeight: 700 }}>{`</${node.name}>`}</Box>
          </>
        )}
      </Box>
    )
  }

  return (
    <Box>
      <ButtonBase
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'flex-start',
          width: '100%',
          textAlign: 'left',
          py: 0.25,
          borderRadius: 1,
          font: 'inherit',
          overflowWrap: 'anywhere',
          '&:hover': { bgcolor: 'action.hover' },
        }}
      >
        {open ? <ArrowDropDownIcon sx={{ flexShrink: 0 }} /> : <ArrowRightIcon sx={{ flexShrink: 0 }} />}
        <Box sx={{ pl: 0.5, minWidth: 0 }}>
          <Label node={node} count={children.length} />
          {!open && node.kind === 'element' && (
            <Box component="span" sx={{ color: COLORS.muted }}>{` ${t('… {count} nút con', { count: children.length })}`}</Box>
          )}
        </Box>
      </ButtonBase>
      {open && (
        <Box sx={{ ml: 1.5, pl: 1, borderLeft: 1, borderColor: 'divider' }}>
          {children.slice(0, shown).map((c, i) => (
            <Row key={i} node={c} depth={depth + 1} mode={mode} />
          ))}
          {children.length > shown && (
            <Button size="small" onClick={() => setShown((s) => s + PAGE)} sx={{ ml: 3 }}>
              {t('Hiện thêm ({count} nút nữa)', { count: children.length - shown })}
            </Button>
          )}
        </Box>
      )}
    </Box>
  )
}

/** Cây thu gọn / mở rộng được. Đổi `mode` hoặc `resetKey` sẽ dựng lại trạng thái mở. */
export function TreeView({ root, mode, resetKey }: { root: TreeNode; mode: ExpandMode; resetKey: number }) {
  return (
    <Box sx={{ fontFamily: MONO, fontSize: '0.9375rem', lineHeight: 1.6 }}>
      <Row key={`${mode}-${resetKey}`} node={root} depth={0} mode={mode} />
    </Box>
  )
}

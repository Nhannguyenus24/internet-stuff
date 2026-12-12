import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import SearchIcon from '@mui/icons-material/Search'
import { t } from '../i18n/index.ts'
import { recentToolIds } from '../lib/recent.ts'
import { searchTools, tools, type ToolDef } from '../tools/registry.tsx'
import { CATEGORY_LABELS } from '../tools/types.ts'

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform)
const SHORTCUT = IS_MAC ? '⌘K' : 'Ctrl K'
const MAX_RESULTS = 40

/** Đang gõ trong ô nhập thì phím "/" là ký tự thường, không mở tìm kiếm. */
function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
}

/** Tìm công cụ từ bất kỳ trang nào: nút trên thanh đầu trang, hoặc Ctrl/⌘ + K, hoặc phím "/". */
export default function ToolSearch() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const navigate = useNavigate()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const combo = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'
      if (combo || (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !isTyping(e.target))) {
        e.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Chưa gõ gì: công cụ dùng gần đây đứng trước
  const results = useMemo<ToolDef[]>(() => {
    if (!open) return []
    if (query.trim()) return searchTools(query).slice(0, MAX_RESULTS)
    const recent = recentToolIds().flatMap((id) => tools.filter((x) => x.id === id))
    return [...recent, ...tools.filter((x) => !recent.includes(x))].slice(0, MAX_RESULTS)
  }, [open, query])

  const close = () => {
    setOpen(false)
    setQuery('')
    setActive(0)
  }
  const go = (tool: ToolDef | undefined) => {
    if (!tool) return
    close()
    navigate(tool.path)
  }

  return (
    <>
      <Button
        color="inherit"
        variant="outlined"
        startIcon={<SearchIcon />}
        onClick={() => setOpen(true)}
        aria-keyshortcuts="Control+K"
        sx={{ display: { xs: 'none', md: 'inline-flex' }, mr: 1, borderColor: 'divider', color: 'text.secondary', fontWeight: 500 }}
      >
        {t('Tìm công cụ')}
        <Box
          component="kbd"
          sx={{ ml: 2, px: 0.75, border: 1, borderColor: 'divider', borderRadius: 1, fontSize: '0.8125rem', fontFamily: 'inherit' }}
        >
          {SHORTCUT}
        </Box>
      </Button>
      <Tooltip title={t('Tìm công cụ')}>
        <IconButton color="inherit" onClick={() => setOpen(true)} aria-label={t('Tìm công cụ')} sx={{ display: { md: 'none' } }}>
          <SearchIcon />
        </IconButton>
      </Tooltip>

      <Dialog
        open={open}
        onClose={close}
        fullWidth
        maxWidth="sm"
        aria-label={t('Tìm công cụ')}
        sx={{ '& .MuiDialog-container': { alignItems: 'flex-start' }, '& .MuiDialog-paper': { mt: { xs: 2, sm: 10 }, mx: 2, width: '100%' } }}
      >
        <Box sx={{ p: 2, pb: 1 }}>
          <TextField
            autoFocus
            fullWidth
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                const step = e.key === 'ArrowDown' ? 1 : -1
                setActive((i) => (results.length ? (i + step + results.length) % results.length : 0))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                go(results[active])
              }
            }}
            placeholder={t('Tìm công cụ… (vd: nén pdf, json, qr, base64)')}
            slotProps={{
              htmlInput: { 'aria-label': t('Tìm công cụ'), autoComplete: 'off', spellCheck: false },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
              },
            }}
          />
        </Box>
        {results.length === 0 ? (
          <Typography color="text.secondary" sx={{ px: 3, pb: 3, pt: 1 }}>
            {t('Không có công cụ nào khớp với “{query}”.', { query })}
          </Typography>
        ) : (
          <List sx={{ px: 1, pb: 1, pt: 0, maxHeight: 'min(60vh, 28rem)', overflowY: 'auto' }}>
            {results.map((tool, i) => (
              <ListItemButton
                key={tool.id}
                selected={i === active}
                onClick={() => go(tool)}
                onMouseMove={() => setActive(i)}
                ref={i === active ? (el: HTMLDivElement | null) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
                sx={{ borderRadius: 2 }}
              >
                <ListItemIcon sx={{ minWidth: 40, color: 'primary.main' }}>{tool.icon}</ListItemIcon>
                <ListItemText
                  primary={tool.name}
                  secondary={`${CATEGORY_LABELS[tool.category]} · ${tool.description}`}
                  slotProps={{ secondary: { noWrap: true } }}
                />
              </ListItemButton>
            ))}
          </List>
        )}
      </Dialog>
    </>
  )
}

import { useEffect, useState, type ReactNode } from 'react'
import { Link as RouterLink, useLocation } from 'react-router'
import AppBar from '@mui/material/AppBar'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Collapse from '@mui/material/Collapse'
import Container from '@mui/material/Container'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Toolbar from '@mui/material/Toolbar'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useColorScheme } from '@mui/material/styles'
import AppsIcon from '@mui/icons-material/Apps'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import FormatSizeIcon from '@mui/icons-material/FormatSize'
import DarkModeIcon from '@mui/icons-material/DarkMode'
import LightModeIcon from '@mui/icons-material/LightMode'
import MenuIcon from '@mui/icons-material/Menu'
import MenuOpenIcon from '@mui/icons-material/MenuOpen'
import TranslateIcon from '@mui/icons-material/Translate'
import { LANGUAGES, language, setLanguage, t } from '../i18n/index.ts'
import { tools, toolsByCategory } from '../tools/registry.tsx'
import { CATEGORY_LABELS, categoryAt } from '../tools/types.ts'
import AppFooter from './AppFooter.tsx'
import AppBreadcrumbs from './AppBreadcrumbs.tsx'
import FeedbackDialog from './FeedbackDialog.tsx'
import FeedbackPrompt from './FeedbackPrompt.tsx'
import ToolSearch from './ToolSearch.tsx'
import { Falling, Garland, Greeting, LogoBadge } from '../holiday/HolidayDecor.tsx'
import { useHoliday } from '../holiday/useHoliday.ts'

const DRAWER_WIDTH = 296
const NAV_COLLAPSED_KEY = 'internet-stuff-nav-collapsed'

function readNavCollapsed(): boolean {
  try {
    return localStorage.getItem(NAV_COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}

const TEXT_SIZES = [
  { scale: 100, label: t('Cỡ chữ: vừa') },
  { scale: 112.5, label: t('Cỡ chữ: to') },
  { scale: 125, label: t('Cỡ chữ: rất to') },
]
const TEXT_SIZE_KEY = 'internet-stuff-text-size'

function readTextSize(): number {
  try {
    const i = Number(localStorage.getItem(TEXT_SIZE_KEY))
    return Number.isInteger(i) && i >= 0 && i < TEXT_SIZES.length ? i : 0
  } catch {
    return 0
  }
}

/** Nút đổi cỡ chữ toàn app (vừa → to → rất to), nhớ lựa chọn cho lần sau. */
function TextSizeToggle() {
  const [index, setIndex] = useState(readTextSize)
  useEffect(() => {
    document.documentElement.style.fontSize = `${TEXT_SIZES[index].scale}%`
    try {
      localStorage.setItem(TEXT_SIZE_KEY, String(index))
    } catch {
      // không lưu được thì thôi
    }
  }, [index])
  const next = (index + 1) % TEXT_SIZES.length
  return (
    <Tooltip title={t('{label} — bấm để đổi', { label: TEXT_SIZES[index].label })}>
      <Button
        color="inherit"
        startIcon={<FormatSizeIcon />}
        onClick={() => setIndex(next)}
        aria-label={t('{label}. Bấm để chuyển sang: {next}', { label: TEXT_SIZES[index].label, next: TEXT_SIZES[next].label })}
        sx={{ mr: 0.5 }}
      >
        <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
          {TEXT_SIZES[index].label}
        </Box>
      </Button>
    </Tooltip>
  )
}

/** Chọn ngôn ngữ giao diện; đổi xong trang tự tải lại (xem i18n/index.ts). */
function LanguageMenu() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const current = language()
  return (
    <>
      <Tooltip title={t('Ngôn ngữ@@ui')}>
        <Button
          color="inherit"
          startIcon={<TranslateIcon />}
          onClick={(e) => setAnchor(e.currentTarget)}
          aria-label={t('Ngôn ngữ: {name}', { name: current.name })}
          aria-haspopup="menu"
          sx={{ mr: 0.5, minWidth: 0 }}
        >
          <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
            {current.name}
          </Box>
          <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' }, textTransform: 'uppercase' }}>
            {current.code}
          </Box>
        </Button>
      </Tooltip>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {LANGUAGES.map((l) => (
          <MenuItem
            key={l.code}
            selected={l.code === current.code}
            lang={l.code}
            onClick={() => {
              setAnchor(null)
              setLanguage(l.code)
            }}
          >
            {l.name}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}

function ModeToggle() {
  const { mode, systemMode, setMode } = useColorScheme()
  const resolved = mode === 'system' ? systemMode : mode
  const next = resolved === 'dark' ? 'light' : 'dark'
  return (
    <Tooltip title={next === 'dark' ? t('Giao diện tối') : t('Giao diện sáng')}>
      <IconButton color="inherit" onClick={() => setMode(next)} aria-label={t('Đổi giao diện sáng/tối')}>
        {next === 'dark' ? <DarkModeIcon /> : <LightModeIcon />}
      </IconButton>
    </Tooltip>
  )
}

function NavContent({ onNavigate }: { onNavigate: () => void }) {
  const { pathname } = useLocation()
  const current = tools.find((t) => t.path === pathname)?.category ?? categoryAt(pathname)
  // Nhóm người dùng tự mở/đóng; nhóm chứa trang hiện tại luôn mở
  const [toggled, setToggled] = useState<Record<string, boolean>>({})
  return (
    <Box sx={{ overflowY: 'auto', pb: 2 }}>
      <List sx={{ px: 1 }}>
        <ListItemButton
          component={RouterLink}
          to="/"
          selected={pathname === '/'}
          onClick={onNavigate}
          sx={{ borderRadius: 2 }}
        >
          <ListItemIcon sx={{ minWidth: 40 }}><AppsIcon /></ListItemIcon>
          <ListItemText primary={t('Tất cả công cụ')} />
        </ListItemButton>
      </List>
      {toolsByCategory.map(({ category, tools: group }) => {
        const open = toggled[category] ?? category === current
        return (
          <List key={category} dense disablePadding sx={{ px: 1 }}>
            <ListItemButton
              onClick={() => setToggled((t) => ({ ...t, [category]: !open }))}
              aria-expanded={open}
              sx={{ borderRadius: 2 }}
            >
              <ListItemText
                primary={CATEGORY_LABELS[category]}
                slotProps={{ primary: { sx: { fontWeight: 700, fontSize: '1rem', color: 'text.primary' } } }}
              />
              <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>
                {group.length}
              </Typography>
              {open ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
            </ListItemButton>
            <Collapse in={open} unmountOnExit>
              {group.map((t) => (
                <ListItemButton
                  key={t.id}
                  component={RouterLink}
                  to={t.path}
                  selected={pathname === t.path}
                  onClick={onNavigate}
                  sx={{ borderRadius: 2 }}
                >
                  <ListItemIcon sx={{ minWidth: 38, color: 'primary.main', '& svg': { fontSize: 22 } }}>
                    {t.icon}
                  </ListItemIcon>
                  <ListItemText primary={t.name} slotProps={{ primary: { sx: { fontSize: '1rem' } } }} />
                </ListItemButton>
              ))}
            </Collapse>
          </List>
        )
      })}
    </Box>
  )
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const isHome = useLocation().pathname === '/'
  const decor = useHoliday()
  const holiday = decor.shown?.holiday
  /** Menu trượt trên màn hình hẹp */
  const [open, setOpen] = useState(false)
  /** Thu gọn thanh bên trên màn hình rộng — nhớ cho lần sau */
  const [collapsed, setCollapsed] = useState(readNavCollapsed)
  useEffect(() => {
    try {
      localStorage.setItem(NAV_COLLAPSED_KEY, collapsed ? '1' : '0')
    } catch {
      // không lưu được thì thôi
    }
  }, [collapsed])
  const navLabel = collapsed ? t('Mở rộng menu') : t('Thu gọn menu')
  /** Hộp thoại góp ý: mở từ cửa sổ hỏi góp ý ở góc dưới hoặc link "Góp ý" ở chân trang */
  const [feedback, setFeedback] = useState<{ open: boolean; rating: 1 | -1 | null; n: number }>({ open: false, rating: null, n: 0 })
  const openFeedback = (rating: 1 | -1 | null) => setFeedback((f) => ({ open: true, rating, n: f.n + 1 }))
  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh' }}>
      <AppBar
        position="fixed"
        color="default"
        elevation={0}
        sx={{
          zIndex: (t) => t.zIndex.drawer + 1,
          bgcolor: 'background.paper',
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Toolbar>
          <IconButton
            edge="start"
            onClick={() => setOpen(true)}
            sx={{ mr: 1, display: { md: 'none' } }}
            aria-label={t('Mở menu')}
          >
            <MenuIcon />
          </IconButton>
          <Tooltip title={navLabel}>
            <IconButton
              edge="start"
              onClick={() => setCollapsed((c) => !c)}
              sx={{ mr: 1, display: { xs: 'none', md: 'inline-flex' } }}
              aria-label={navLabel}
              aria-expanded={!collapsed}
              aria-controls="app-nav"
            >
              {collapsed ? <MenuIcon /> : <MenuOpenIcon sx={{ transform: (t) => (t.direction === 'rtl' ? 'scaleX(-1)' : undefined) }} />}
            </IconButton>
          </Tooltip>
          <Box sx={{ position: 'relative', width: 28, height: 28, mr: 1.5, flexShrink: 0 }}>
            <Box component="img" src="/favicon.svg" alt="" sx={{ width: 28, height: 28, display: 'block' }} />
            {holiday && <LogoBadge holiday={holiday} />}
          </Box>
          <Typography
            variant="h6"
            noWrap
            component={RouterLink}
            to="/"
            aria-label="Internet Stuff"
            sx={{ color: 'text.primary', textDecoration: 'none', flexGrow: 1, minWidth: 0 }}
          >
            {/* Màn hình hẹp chỉ đủ chỗ cho logo + các nút: ẩn chữ thay vì để nó bị cắt thành "I…" */}
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
              Internet Stuff
            </Box>
          </Typography>
          <ToolSearch />
          <LanguageMenu />
          <TextSizeToggle />
          <ModeToggle />
        </Toolbar>
      </AppBar>

      <Drawer
        variant="temporary"
        open={open}
        onClose={() => setOpen(false)}
        sx={{ display: { xs: 'block', md: 'none' }, '& .MuiDrawer-paper': { width: DRAWER_WIDTH } }}
      >
        <Toolbar />
        <NavContent onNavigate={() => setOpen(false)} />
      </Drawer>
      <Drawer
        variant="permanent"
        id="app-nav"
        sx={(theme) => {
          // Thu gọn = co chiều rộng về 0; ẩn hẳn (visibility) sau khi co xong để Tab không lọt vào menu
          const duration = theme.transitions.duration.standard
          const transition = [
            theme.transitions.create('width', { duration }),
            `visibility 0s linear ${collapsed ? duration : 0}ms`,
          ].join(', ')
          const width = collapsed ? 0 : DRAWER_WIDTH
          return {
            display: { xs: 'none', md: 'block' },
            width,
            flexShrink: 0,
            transition,
            '& .MuiDrawer-paper': {
              width,
              overflowX: 'hidden',
              visibility: collapsed ? 'hidden' : 'visible',
              transition,
              bgcolor: 'background.default',
            },
          }
        }}
      >
        {/* Giữ nguyên bề rộng nội dung trong lúc co/giãn để chữ không bị dồn dòng */}
        <Box sx={{ width: DRAWER_WIDTH, display: 'flex', flexDirection: 'column', minHeight: 0, flexGrow: 1 }}>
          <Toolbar />
          <NavContent onNavigate={() => {}} />
        </Box>
      </Drawer>

      <Box component="main" sx={{ position: 'relative', flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {/* Mốc để dây treo bám ngay dưới thanh trên cùng, cao bao nhiêu cũng đúng chỗ */}
        <Box sx={{ position: 'relative' }}>
          <Toolbar />
          {holiday && <Garland holiday={holiday} />}
        </Box>
        {holiday && isHome && <Falling holiday={holiday} />}
        <Container maxWidth="lg" sx={{ position: 'relative', py: { xs: 3, md: 5 } }}>
          {isHome && decor.shown && <Greeting holiday={decor.shown.holiday} text={decor.shown.greeting} />}
          <AppBreadcrumbs />
          {children}
        </Container>
        <AppFooter onFeedback={() => openFeedback(null)} decor={decor.today ? decor : undefined} />
        <FeedbackPrompt onRate={openFeedback} suspended={feedback.open} />
        <FeedbackDialog
          key={feedback.n}
          open={feedback.open}
          initialRating={feedback.rating}
          onClose={() => setFeedback((f) => ({ ...f, open: false }))}
        />
      </Box>
    </Box>
  )
}

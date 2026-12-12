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
import { tools, toolsByCategory } from '../tools/registry.tsx'

const DRAWER_WIDTH = 296

const TEXT_SIZES = [
  { scale: 100, label: 'Cỡ chữ: vừa' },
  { scale: 112.5, label: 'Cỡ chữ: to' },
  { scale: 125, label: 'Cỡ chữ: rất to' },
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
    <Tooltip title={`${TEXT_SIZES[index].label} — bấm để đổi`}>
      <Button
        color="inherit"
        startIcon={<FormatSizeIcon />}
        onClick={() => setIndex(next)}
        aria-label={`${TEXT_SIZES[index].label}. Bấm để chuyển sang ${TEXT_SIZES[next].label.toLowerCase()}`}
        sx={{ mr: 0.5 }}
      >
        <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
          {TEXT_SIZES[index].label}
        </Box>
      </Button>
    </Tooltip>
  )
}

function ModeToggle() {
  const { mode, systemMode, setMode } = useColorScheme()
  const resolved = mode === 'system' ? systemMode : mode
  const next = resolved === 'dark' ? 'light' : 'dark'
  return (
    <Tooltip title={next === 'dark' ? 'Giao diện tối' : 'Giao diện sáng'}>
      <IconButton color="inherit" onClick={() => setMode(next)} aria-label="Đổi giao diện sáng/tối">
        {next === 'dark' ? <DarkModeIcon /> : <LightModeIcon />}
      </IconButton>
    </Tooltip>
  )
}

function NavContent({ onNavigate }: { onNavigate: () => void }) {
  const { pathname } = useLocation()
  const current = tools.find((t) => t.path === pathname)?.category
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
          <ListItemText primary="Tất cả công cụ" />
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
                primary={category}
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
  const [open, setOpen] = useState(false)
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
            aria-label="Mở menu"
          >
            <MenuIcon />
          </IconButton>
          <Box component="img" src="/favicon.svg" alt="" sx={{ width: 28, height: 28, mr: 1.5, flexShrink: 0 }} />
          <Typography
            variant="h6"
            noWrap
            component={RouterLink}
            to="/"
            sx={{ color: 'text.primary', textDecoration: 'none', flexGrow: 1, minWidth: 0 }}
          >
            Internet Stuff
          </Typography>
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
        sx={{
          display: { xs: 'none', md: 'block' },
          width: DRAWER_WIDTH,
          flexShrink: 0,
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH, bgcolor: 'background.default' },
        }}
      >
        <Toolbar />
        <NavContent onNavigate={() => {}} />
      </Drawer>

      <Box component="main" sx={{ flexGrow: 1, minWidth: 0 }}>
        <Toolbar />
        <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
          {children}
        </Container>
      </Box>
    </Box>
  )
}

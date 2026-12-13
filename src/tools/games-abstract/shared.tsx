import type { ReactNode } from 'react'
import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ReplayIcon from '@mui/icons-material/Replay'
import UndoIcon from '@mui/icons-material/Undo'
import { t } from '../../i18n/index.ts'
import type { Level } from './search.ts'
import type { GameApi, Mode } from './game.ts'

const LEVEL_LABEL: Record<Level, string> = {
  easy: t('Dễ'),
  medium: t('Vừa'),
  hard: t('Khó'),
}

/** Khối thiết lập chung: đấu với máy / hai người, mức độ, chọn bên, cùng các tuỳ chọn riêng của từng trò. */
export function GameSettings<C, S>({ game, sides, children }: { game: GameApi<C, S>; sides: [string, string]; children?: ReactNode }) {
  const { settings, setSettings } = game
  return (
    <Stack spacing={2}>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={settings.mode}
        onChange={(_, v: Mode | null) => v && setSettings({ mode: v })}
        sx={{ flexWrap: 'wrap' }}
      >
        <ToggleButton value="ai">{t('Đấu với máy')}</ToggleButton>
        <ToggleButton value="pvp">{t('Hai người')}</ToggleButton>
      </ToggleButtonGroup>
      {settings.mode === 'ai' && (
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 2 }}>
          <TextField
            select
            size="small"
            label={t('Mức độ')}
            value={settings.level}
            onChange={(e) => setSettings({ level: e.target.value as Level })}
            sx={{ minWidth: 130 }}
          >
            {(['easy', 'medium', 'hard'] as const).map((l) => (
              <MenuItem key={l} value={l}>
                {LEVEL_LABEL[l]}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label={t('Bạn cầm')}
            value={settings.human}
            onChange={(e) => setSettings({ human: Number(e.target.value) === 1 ? 1 : 0 })}
            sx={{ minWidth: 170 }}
          >
            <MenuItem value={0}>{sides[0]}</MenuItem>
            <MenuItem value={1}>{sides[1]}</MenuItem>
          </TextField>
        </Stack>
      )}
      {children}
      {game.pending && (
        <Typography variant="body2" color="warning.main">
          {t('Tuỳ chọn mới sẽ áp dụng khi bạn bấm "Ván mới".')}
        </Typography>
      )}
    </Stack>
  )
}

/** Hàng nút Ván mới / Đi lại / Chơi lại. */
export function GameActions<C, S>({ game }: { game: GameApi<C, S> }) {
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
      <Button variant={game.pending || game.over ? 'contained' : 'outlined'} startIcon={<AddIcon />} onClick={game.newGame}>
        {t('Ván mới')}
      </Button>
      <Button variant="outlined" startIcon={<UndoIcon />} onClick={game.undo} disabled={!game.canUndo}>
        {t('Đi lại')}
      </Button>
      <Button color="inherit" startIcon={<ReplayIcon />} onClick={game.restart} disabled={!game.moves.length}>
        {t('Chơi lại')}
      </Button>
    </Stack>
  )
}

/** Dòng trạng thái phía trên bàn cờ, có vòng quay khi máy đang nghĩ. */
export function StatusLine({ children, thinking, tone }: { children: ReactNode; thinking?: boolean; tone?: 'success' | 'normal' }) {
  return (
    <Stack direction="row" spacing={1.25} role="status" aria-live="polite" sx={{ alignItems: 'center', minHeight: 32 }}>
      {thinking && <CircularProgress size={18} />}
      <Typography sx={{ fontWeight: 700, color: tone === 'success' ? 'success.main' : 'text.primary' }}>{children}</Typography>
    </Stack>
  )
}

/** Luật chơi gập/mở được. */
export function RulesSection({ children, defaultExpanded = false }: { children: ReactNode; defaultExpanded?: boolean }) {
  return (
    <Accordion variant="outlined" disableGutters defaultExpanded={defaultExpanded}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography sx={{ fontWeight: 600 }}>{t('Luật chơi & cách chơi')}</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1.25} sx={{ '& ul': { m: 0, pl: 3 }, '& li': { mb: 0.5 } }}>
          {children}
        </Stack>
      </AccordionDetails>
    </Accordion>
  )
}

/** Bố cục chung: bàn cờ bên trái, bảng điều khiển bên phải (xếp dọc trên điện thoại). */
export function GameLayout({ board, side }: { board: ReactNode; side: ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gap: 3, alignItems: 'start', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 3fr) minmax(280px, 2fr)' } }}>
      <Box sx={{ minWidth: 0 }}>{board}</Box>
      <Stack spacing={3} sx={{ minWidth: 0 }}>
        {side}
      </Stack>
    </Box>
  )
}

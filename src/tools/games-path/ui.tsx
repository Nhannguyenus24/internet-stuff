import type { ReactNode } from 'react'
import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import FactCheckIcon from '@mui/icons-material/FactCheckOutlined'
import LightbulbIcon from '@mui/icons-material/LightbulbOutlined'
import ReplayIcon from '@mui/icons-material/Replay'
import UndoIcon from '@mui/icons-material/Undo'
import VisibilityIcon from '@mui/icons-material/VisibilityOutlined'
import TimerIcon from '@mui/icons-material/TimerOutlined'
import { t } from '../../i18n/index.ts'
import { formatTime, LEVELS, levelLabel, type Level, type PuzzleGame } from './game.ts'

/** Hàng chọn cỡ bảng / độ khó / ván mới + các nút thao tác + đồng hồ. */
export function GameBar<P, S>({
  game,
  sizes,
  onHint,
  onCheck,
  onReveal,
  extra,
}: {
  game: PuzzleGame<P, S>
  sizes: number[]
  onHint: () => void
  onCheck: () => void
  onReveal: () => void
  extra?: ReactNode
}) {
  const busy = game.generating || !game.puzzle
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <TextField
          select
          size="small"
          label={t('Cỡ bảng')}
          value={game.size}
          onChange={(e) => game.newGame(Number(e.target.value), game.level)}
          sx={{ minWidth: 110 }}
        >
          {sizes.map((s) => (
            <MenuItem key={s} value={s}>
              {s}×{s}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label={t('Độ khó')}
          value={game.level}
          onChange={(e) => game.newGame(game.size, e.target.value as Level)}
          sx={{ minWidth: 110 }}
        >
          {LEVELS.map((l) => (
            <MenuItem key={l} value={l}>
              {levelLabel(l)}
            </MenuItem>
          ))}
        </TextField>
        <Button
          variant="contained"
          size="small"
          startIcon={game.generating ? <CircularProgress size={16} color="inherit" /> : <AddIcon />}
          disabled={game.generating}
          onClick={() => game.newGame(game.size, game.level)}
        >
          {game.generating ? t('Đang tạo đề…') : t('Ván mới')}
        </Button>
        <Box sx={{ flexGrow: 1 }} />
        <Clock game={game} />
      </Stack>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
        <Button size="small" variant="outlined" startIcon={<UndoIcon />} disabled={busy || !game.canUndo} onClick={game.undo}>
          {t('Hoàn tác')}
        </Button>
        <Button size="small" variant="outlined" startIcon={<ReplayIcon />} disabled={busy} onClick={game.restart}>
          {t('Chơi lại')}
        </Button>
        <Button size="small" variant="outlined" startIcon={<LightbulbIcon />} disabled={busy || game.solved} onClick={onHint}>
          {t('Gợi ý')}
        </Button>
        <Button size="small" variant="outlined" startIcon={<FactCheckIcon />} disabled={busy || game.solved} onClick={onCheck}>
          {t('Kiểm tra')}
        </Button>
        <Button size="small" variant="outlined" color="inherit" startIcon={<VisibilityIcon />} disabled={busy || game.solved} onClick={onReveal}>
          {t('Xem lời giải')}
        </Button>
        <FormControlLabel
          control={<Switch checked={game.showErrors} onChange={(e) => game.setShowErrors(e.target.checked)} />}
          label={t('Tô đỏ chỗ sai')}
          sx={{ ml: 0.5 }}
        />
        {extra}
      </Stack>
    </Stack>
  )
}

function Clock<P, S>({ game }: { game: PuzzleGame<P, S> }) {
  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', color: 'text.secondary' }} aria-label={t('Thời gian')}>
      <TimerIcon fontSize="small" />
      <Typography sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{formatTime(game.elapsed())}</Typography>
    </Stack>
  )
}

/** Thông báo dưới bàn chơi: thắng, kết quả kiểm tra, lỗi tạo đề. */
export function GameStatus<P, S>({ game }: { game: PuzzleGame<P, S> }) {
  if (game.error) return <Alert severity="error">{t('Không tạo được đề: {error}', { error: game.error })}</Alert>
  if (game.solved) {
    return (
      <Alert severity={game.revealed ? 'info' : 'success'} role="status">
        {game.revealed
          ? t('Đây là lời giải. Bấm "Ván mới" để chơi đề khác.')
          : game.hints
            ? t('Hoàn thành trong {time} (dùng {hints} gợi ý)!', { time: formatTime(game.elapsed()), hints: game.hints })
            : t('Hoàn thành trong {time}! Giỏi quá!', { time: formatTime(game.elapsed()) })}
      </Alert>
    )
  }
  if (game.message) {
    return (
      <Alert severity={game.message.severity} role="status" onClose={() => game.setMessage(null)}>
        {game.message.text}
      </Alert>
    )
  }
  return null
}

/** Khung chứa bàn chơi: canh giữa, không cho trang cuộn khi kéo trên bàn (điện thoại). */
export function BoardFrame({ children, busy, maxWidth = 620 }: { children: ReactNode; busy: boolean; maxWidth?: number }) {
  return (
    <Box sx={{ position: 'relative', width: '100%', maxWidth, mx: 'auto' }}>
      <Box sx={{ opacity: busy ? 0.35 : 1, transition: 'opacity 150ms' }}>{children}</Box>
      {busy && (
        <Stack sx={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }} spacing={1}>
          <CircularProgress />
          <Typography color="text.secondary">{t('Đang tạo đề có lời giải duy nhất…')}</Typography>
        </Stack>
      )}
    </Box>
  )
}

/** Khối "Luật chơi & cách chơi" thu gọn được. */
export function RulesSection({ rules, controls }: { rules: ReactNode[]; controls: ReactNode[] }) {
  return (
    <Accordion variant="outlined" disableGutters>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography sx={{ fontWeight: 600 }}>{t('Luật chơi & cách chơi')}</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={2}>
          <Box>
            <Typography variant="subtitle2" gutterBottom>
              {t('Luật')}
            </Typography>
            <Box component="ul" sx={{ m: 0, pl: 3 }}>
              {rules.map((r, i) => (
                <Typography component="li" key={i} sx={{ py: 0.25 }}>
                  {r}
                </Typography>
              ))}
            </Box>
          </Box>
          <Box>
            <Typography variant="subtitle2" gutterBottom>
              {t('Điều khiển')}
            </Typography>
            <Box component="ul" sx={{ m: 0, pl: 3 }}>
              {controls.map((r, i) => (
                <Typography component="li" key={i} sx={{ py: 0.25 }}>
                  {r}
                </Typography>
              ))}
            </Box>
          </Box>
          <Typography variant="body2" color="text.secondary">
            {t(
              'Mọi đề đều do máy tạo ngẫu nhiên và được bộ giải kiểm tra là có đúng một lời giải. Ván đang chơi được tự lưu trên trình duyệt này — tắt trang mở lại vẫn chơi tiếp được.',
            )}
          </Typography>
        </Stack>
      </AccordionDetails>
    </Accordion>
  )
}

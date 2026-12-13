import { useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { Section } from '../text/ui.tsx'
import { MONO } from '../../theme.ts'
import { t } from '../../i18n/index.ts'
import LatinGame, { RulesList, type ExtraContext } from './LatinGame.tsx'
import { sumCombos } from './model.ts'

/** Bảng tra tổ hợp: k chữ số khác nhau 1–9 có tổng S. Tự điền theo lồng của ô đang chọn. */
function CageCombos({ puzzle, selected, values }: ExtraContext) {
  const cage = selected === null ? null : puzzle.cages.find((c) => c.cells.includes(selected)) ?? null
  const [sum, setSum] = useState(cage ? String(cage.target) : '15')
  const [size, setSize] = useState(cage ? cage.cells.length : 3)
  const placed = cage ? cage.cells.map((c) => values[c]).filter(Boolean) : []
  const target = Number(sum)
  const combos = useMemo(() => (Number.isInteger(target) && target > 0 ? sumCombos(target, size) : []), [target, size])
  const fits = (combo: number[]) => placed.every((v) => combo.includes(v))
  const anyFit = combos.filter(fits)
  const common = anyFit.length ? [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => anyFit.every((c) => c.includes(d))) : []
  const never = anyFit.length ? [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !anyFit.some((c) => c.includes(d))) : []

  return (
    <Section title={t('Tổ hợp tổng lồng')}>
      <Stack direction="row" spacing={1.5} sx={{ mb: 1.5 }}>
        <TextField
          size="small"
          label={t('Tổng')}
          value={sum}
          onChange={(e) => setSum(e.target.value.replace(/\D/g, '').slice(0, 2))}
          slotProps={{ htmlInput: { inputMode: 'numeric' } }}
          sx={{ width: 100 }}
        />
        <TextField select size="small" label={t('Số ô')} value={size} onChange={(e) => setSize(Number(e.target.value))} sx={{ width: 100 }}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => (
            <MenuItem key={k} value={k}>
              {k}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      {combos.length === 0 ? (
        <Typography color="text.secondary">{t('Không có tổ hợp nào.')}</Typography>
      ) : (
        <>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
            {combos.map((c) => (
              <Box
                key={c.join('')}
                sx={{
                  fontFamily: MONO,
                  fontWeight: 700,
                  px: 1,
                  py: 0.25,
                  borderRadius: 1,
                  border: 1,
                  borderColor: fits(c) ? 'primary.main' : 'divider',
                  color: fits(c) ? 'text.primary' : 'text.disabled',
                  textDecoration: fits(c) ? 'none' : 'line-through',
                }}
              >
                {c.join('')}
              </Box>
            ))}
          </Box>
          {anyFit.length > 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
              {common.length > 0 && t('Chắc chắn có: {digits}.', { digits: common.join(', ') })} {never.length > 0 && t('Không thể có: {digits}.', { digits: never.join(', ') })}
            </Typography>
          )}
        </>
      )}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
        {t('Chọn một ô để tự điền tổng và số ô của lồng; tổ hợp không chứa các số đã điền trong lồng bị gạch.')}
      </Typography>
    </Section>
  )
}

export default function KillerSudokuPage() {
  return (
    <LatinGame
      kind="killer"
      storageKey="game-killer-sudoku"
      title={t('Killer Sudoku')}
      description={t('Sudoku 9×9 gần như không có số cho sẵn: thay vào đó là các lồng nét đứt ghi tổng các số bên trong.')}
      sizes={[9]}
      defaultSize={9}
      extra={(ctx) => {
        // đổi lồng đang chọn → dựng lại bảng với tổng / số ô của lồng mới
        const ci = ctx.selected === null ? -1 : ctx.puzzle.cages.findIndex((c) => c.cells.includes(ctx.selected!))
        return <CageCombos key={ci < 0 ? 'none' : ci} {...ctx} />
      }}
      rules={
        <RulesList
          items={[
            t('Luật sudoku thường: mỗi hàng, mỗi cột và mỗi khối 3×3 chứa đủ các số từ 1 đến 9, không lặp.'),
            t('Các lồng viền nét đứt ghi tổng ở góc: các số trong lồng cộng lại phải bằng tổng đó.'),
            t('Trong một lồng không được lặp số (kể cả khi các ô không cùng hàng, cột hay khối).'),
            t('Mẹo "quy tắc 45": mỗi hàng, cột, khối có tổng 45 — trừ tổng các lồng nằm trọn trong đó sẽ ra tổng các ô còn lại.'),
            t('Bảng "Tổ hợp tổng lồng" liệt kê các bộ số khác nhau cho ra tổng của lồng đang chọn, ví dụ lồng 2 ô tổng 3 chỉ có thể là 1 và 2.'),
            t('Bấm một ô rồi bấm số (hoặc gõ phím số). Bật "Ghi chú" để ghi các khả năng nhỏ trong ô. Câu đố luôn có đúng một lời giải.'),
          ]}
        />
      }
    />
  )
}

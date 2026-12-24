import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { CurrencySelect, NumField } from '../finance/parts.tsx'
import { formatMoney, num, useCurrency } from '../finance/money.ts'
import { parseLines } from '../random/lines.ts'
import { Section, StatGrid } from '../text/ui.tsx'
import { settle } from './calc.ts'
import { rowsOf, useStored } from './store.ts'

interface Row {
  what: string
  amount: string
  payer: string
  /** Những người KHÔNG chịu khoản này — lưu ngược để người thêm sau mặc định được tính vào */
  out: string[]
}
const EMPTY: Row = { what: '', amount: '', payer: '', out: [] }

export default function SplitExpensesPage() {
  const [currency, setCurrency] = useCurrency()
  const [names, setNames] = useStored('everyday-split-names', '', (v) => typeof v === 'string')
  const [rows, setRows] = useStored<Row[]>('everyday-split-rows', [EMPTY], rowsOf('what', 'amount', 'payer', 'out'))
  const people = [...new Set(parseLines(names))]
  const patch = (i: number, p: Partial<Row>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...p } : r)))

  const digits = ['VND', 'JPY', 'KRW'].includes(currency) ? 0 : 2
  const expenses = rows.map((r) => ({ amount: num(r.amount), payer: r.payer, sharers: people.filter((p) => !r.out.includes(p)) }))
  const usable = expenses.filter((e) => e.amount > 0 && people.includes(e.payer) && e.sharers.length > 0)
  const result = people.length >= 2 && usable.length > 0 ? settle(people, usable, digits) : null
  const money = (n: number) => formatMoney(n, currency)
  const lines = result?.transfers.map((x) => t('{from} chuyển cho {to}: {amount}', { from: x.from, to: x.to, amount: money(x.amount) })) ?? []

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Chia tiền nhóm')}
        description={t('Ai trả trước bao nhiêu, ai cần chuyển cho ai — gom lại còn ít lượt chuyển.')}
        note={t('Chạy hoàn toàn trên trình duyệt. Danh sách chỉ được lưu trên máy này để lần sau mở lại vẫn còn.')}
      />
      <Section title={t('Thành viên')} action={<CurrencySelect value={currency} onChange={setCurrency} />}>
        <TextField
          multiline
          fullWidth
          minRows={3}
          maxRows={10}
          value={names}
          onChange={(e) => setNames(e.target.value)}
          placeholder={t('Mỗi dòng một tên')}
          slotProps={{ htmlInput: { 'aria-label': t('Thành viên') } }}
        />
      </Section>
      <Section title={t('Các khoản chi')}>
        <Stack spacing={2}>
          {rows.map((r, i) => (
            <Paper key={i} variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={1.5}>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <TextField
                    fullWidth
                    label={t('Khoản chi')}
                    value={r.what}
                    onChange={(e) => patch(i, { what: e.target.value })}
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                  {rows.length > 1 && (
                    <IconButton aria-label={t('Xoá khoản chi này')} onClick={() => setRows(rows.filter((_, k) => k !== i))}>
                      <CloseIcon />
                    </IconButton>
                  )}
                </Stack>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                  <NumField label={t('Số tiền')} value={r.amount} onChange={(v) => patch(i, { amount: v })} currency={currency} />
                  <TextField
                    select
                    fullWidth
                    label={t('Người trả')}
                    value={people.includes(r.payer) ? r.payer : ''}
                    onChange={(e) => patch(i, { payer: e.target.value })}
                    disabled={people.length === 0}
                    slotProps={{ inputLabel: { shrink: true } }}
                  >
                    {people.map((p) => (
                      <MenuItem key={p} value={p}>
                        {p}
                      </MenuItem>
                    ))}
                  </TextField>
                </Stack>
                {people.length > 0 && (
                  <Stack direction="row" useFlexGap spacing={0.75} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                    <Typography variant="body2" color="text.secondary">
                      {t('Chia cho')}
                    </Typography>
                    {people.map((p) => {
                      const on = !r.out.includes(p)
                      return (
                        <Chip
                          key={p}
                          label={p}
                          color={on ? 'primary' : 'default'}
                          variant={on ? 'filled' : 'outlined'}
                          aria-pressed={on}
                          onClick={() => patch(i, { out: on ? [...r.out, p] : r.out.filter((x) => x !== p) })}
                        />
                      )
                    })}
                  </Stack>
                )}
              </Stack>
            </Paper>
          ))}
          <Button startIcon={<AddIcon />} onClick={() => setRows([...rows, EMPTY])} sx={{ alignSelf: 'flex-start' }}>
            {t('Thêm khoản chi')}
          </Button>
        </Stack>
      </Section>
      <Section title={t('Ai chuyển cho ai')} action={lines.length > 0 && <CopyButton text={lines.join('\n')} label={t('Chép kết quả')} />}>
        {result ? (
          <Stack spacing={2}>
            {lines.length > 0 ? (
              <Box component="ul" sx={{ m: 0, pl: 3 }}>
                {lines.map((l) => (
                  <Typography key={l} component="li" sx={{ fontSize: '1.125rem', fontWeight: 600, py: 0.25, overflowWrap: 'anywhere' }}>
                    {l}
                  </Typography>
                ))}
              </Box>
            ) : (
              <Typography>{t('Không ai nợ ai.')}</Typography>
            )}
            <StatGrid
              min={200}
              items={[
                { label: t('Tổng chi'), value: money(result.total), primary: true },
                ...result.people.map((p) => ({ label: p.name, value: money(p.share), hint: t('Đã trả {amount}', { amount: money(p.paid) }) })),
              ]}
            />
          </Stack>
        ) : (
          <Typography color="text.secondary">{t('Nhập ít nhất hai tên, rồi điền số tiền và người trả để xem kết quả.')}</Typography>
        )}
      </Section>
    </Stack>
  )
}

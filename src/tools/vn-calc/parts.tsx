import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import { t } from '../../i18n/index.ts'
import { formatNumber } from '../math/number.ts'
import { vnd } from './format.ts'
import type { TierLine } from './tariffs.ts'

/** Khoảng của bậc: "0 – 100", "101 – 200", "Từ 701 trở lên" */
function rangeLabel(l: TierLine): string {
  if (l.to === Infinity) return t('Từ {n} trở lên', { n: formatNumber(l.from === 0 ? 0 : l.from + 1) })
  return `${formatNumber(l.from === 0 ? 0 : l.from + 1)} – ${formatNumber(l.to)}`
}

/** Bảng chia bậc: Bậc | Mức | Đơn giá | Lượng dùng | Thành tiền */
export function TierTable({ lines, unit }: { lines: TierLine[]; unit: string }) {
  return (
    <TableContainer>
      <Table size="small" sx={{ minWidth: 480, '& td, & th': { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ pl: 0 }}>{t('Bậc')}</TableCell>
            <TableCell>{t('Mức ({unit})', { unit })}</TableCell>
            <TableCell align="right">{t('Đơn giá (đ/{unit})', { unit })}</TableCell>
            <TableCell align="right">{t('Lượng dùng ({unit})', { unit })}</TableCell>
            <TableCell align="right" sx={{ pr: 0 }}>
              {t('Thành tiền')}
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {lines.filter((l) => l.to > l.from).map((l) => (
            <TableRow key={l.index} sx={{ opacity: l.qty > 0 ? 1 : 0.5 }}>
              <TableCell sx={{ pl: 0 }}>{l.index + 1}</TableCell>
              <TableCell>{rangeLabel(l)}</TableCell>
              <TableCell align="right">{formatNumber(l.price)}</TableCell>
              <TableCell align="right">{formatNumber(l.qty, 8)}</TableCell>
              <TableCell align="right" sx={{ pr: 0 }}>
                {vnd(l.amount)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

/** Bảng tổng hợp "nhãn — số tiền", dòng cuối in đậm. */
export function SummaryTable({ rows }: { rows: [string, number, boolean?][] }) {
  return (
    <TableContainer>
      <Table size="small" sx={{ '& td': { fontVariantNumeric: 'tabular-nums' } }}>
        <TableBody>
          {rows.map(([label, value, strong]) => (
            <TableRow key={label}>
              <TableCell sx={{ fontWeight: strong ? 700 : 400, pl: 0 }}>{label}</TableCell>
              <TableCell align="right" sx={{ fontWeight: strong ? 700 : 400, whiteSpace: 'nowrap', pr: 0 }}>
                {vnd(value)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

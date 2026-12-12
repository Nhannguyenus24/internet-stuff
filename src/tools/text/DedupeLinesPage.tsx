import { useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { dedupeLines, type DedupeOptions } from './lib.ts'
import { Section } from './ui.tsx'

const nf = new Intl.NumberFormat('vi-VN')

export default function DedupeLinesPage() {
  const [text, setText] = useState('')
  const [o, setO] = useState<DedupeOptions>({ ignoreCase: false, trim: true, keep: 'first', dropEmpty: false })
  const r = useMemo(() => dedupeLines(text, o), [text, o])
  const set = (p: Partial<DedupeOptions>) => setO((s) => ({ ...s, ...p }))

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="Xoá dòng trùng lặp"
        description="Giữ lại mỗi dòng một lần, giữ nguyên thứ tự — hợp để lọc danh sách email, từ khoá, mã đơn…"
      />
      <Section>
        <Stack direction="row" useFlexGap spacing={2} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <FormControlLabel
            control={<Checkbox checked={o.ignoreCase} onChange={(e) => set({ ignoreCase: e.target.checked })} />}
            label="Không phân biệt hoa/thường"
          />
          <FormControlLabel
            control={<Checkbox checked={o.trim} onChange={(e) => set({ trim: e.target.checked })} />}
            label="Bỏ khoảng trắng đầu/cuối dòng"
          />
          <FormControlLabel
            control={<Checkbox checked={o.dropEmpty} onChange={(e) => set({ dropEmpty: e.target.checked })} />}
            label="Xoá dòng trống"
          />
          <ToggleButtonGroup
            exclusive
            size="small"
            color="primary"
            value={o.keep}
            onChange={(_, v: 'first' | 'last' | null) => v && set({ keep: v })}
            aria-label="Giữ lần xuất hiện nào"
          >
            <ToggleButton value="first">Giữ dòng đầu tiên</ToggleButton>
            <ToggleButton value="last">Giữ dòng cuối cùng</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
      </Section>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' } }}>
        <CodeField
          label="Danh sách gốc"
          value={text}
          onChange={setText}
          placeholder={'Mỗi dòng một mục…'}
          minRows={12}
          noWrap
          actions={
            <Button size="small" disabled={!text} onClick={() => setText('')}>
              Xoá
            </Button>
          }
        />
        <CodeField
          label="Kết quả"
          value={r.text}
          minRows={12}
          noWrap
          actions={
            <Button
              size="small"
              startIcon={<DownloadIcon fontSize="small" />}
              disabled={!r.text}
              onClick={() => downloadText(r.text, 'khong-trung.txt')}
            >
              Tải về
            </Button>
          }
        />
      </Box>
      {r.total > 0 && (
        <Alert severity={r.removedDuplicates + r.removedEmpty > 0 ? 'success' : 'info'} role="status">
          {r.removedDuplicates > 0
            ? `Đã xoá ${nf.format(r.removedDuplicates)} dòng trùng`
            : 'Không có dòng nào trùng'}
          {r.removedEmpty > 0 ? ` và ${nf.format(r.removedEmpty)} dòng trống` : ''} — từ {nf.format(r.total)} dòng còn{' '}
          {nf.format(r.kept)} dòng.
        </Alert>
      )}
    </Stack>
  )
}

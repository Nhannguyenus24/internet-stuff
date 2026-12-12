import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import { t } from '../../i18n/index.ts'
import { newId, patchText, type EditObject } from './objects.ts'

const SWATCHES = ['#000000', '#1b3a8c', '#c62828', '#2e7d32', '#ffffff']

export function ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  return (
    <Box>
      <Typography variant="body2" sx={{ mb: 0.5 }}>
        {label}
      </Typography>
      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.75 }}>
        {SWATCHES.map((c) => (
          <Box
            key={c}
            component="button"
            type="button"
            aria-label={c}
            aria-pressed={value.toLowerCase() === c}
            onClick={() => onChange(c)}
            sx={{
              width: 32,
              height: 32,
              minWidth: 32,
              p: 0,
              borderRadius: '50%',
              bgcolor: c,
              cursor: 'pointer',
              border: '2px solid',
              borderColor: 'divider',
              outline: value.toLowerCase() === c ? '3px solid' : 'none',
              outlineColor: 'primary.main',
              outlineOffset: 2,
            }}
          />
        ))}
        <Box
          component="input"
          type="color"
          aria-label={t('Màu khác')}
          value={value}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
          sx={{ width: 40, height: 34, p: 0, border: 'none', bgcolor: 'transparent', cursor: 'pointer' }}
        />
      </Stack>
    </Box>
  )
}

/** Bảng chỉnh thuộc tính của đối tượng đang chọn. */
export default function Inspector({
  object,
  onChange,
  onDelete,
  onDuplicate,
}: {
  object: EditObject
  onChange: (o: EditObject) => void
  onDelete: () => void
  onDuplicate?: (o: EditObject) => void
}) {
  const o = object
  return (
    <Stack spacing={2}>
      {o.kind === 'text' && (
        <>
          <TextField
            label={t('Nội dung chữ')}
            value={o.text}
            multiline
            minRows={1}
            maxRows={6}
            autoFocus
            onFocus={(e) => e.target.select()}
            onChange={(e) => onChange(patchText(o, { text: e.target.value }))}
            fullWidth
          />
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1.5 }}>
            <TextField
              label={t('Cỡ chữ')}
              type="number"
              value={o.fontSize}
              onChange={(e) => {
                const v = Number(e.target.value)
                if (v >= 4 && v <= 200) onChange(patchText(o, { fontSize: v }))
              }}
              slotProps={{ htmlInput: { min: 4, max: 200, step: 1 } }}
              sx={{ width: 110 }}
            />
            <FormControlLabel
              control={<Switch checked={o.bold} onChange={(e) => onChange(patchText(o, { bold: e.target.checked }))} />}
              label={t('Chữ đậm')}
            />
          </Stack>
          <ColorPicker label={t('Màu chữ')} value={o.color} onChange={(color) => onChange({ ...o, color })} />
        </>
      )}
      {o.kind === 'rect' && (
        <>
          <FormControlLabel
            control={
              <Switch checked={o.fill !== null} onChange={(e) => onChange({ ...o, fill: e.target.checked ? '#ffffff' : null })} />
            }
            label={t('Tô màu nền')}
          />
          {o.fill !== null && <ColorPicker label={t('Màu nền')} value={o.fill} onChange={(fill) => onChange({ ...o, fill })} />}
          <FormControlLabel
            control={
              <Switch
                checked={o.stroke !== null}
                onChange={(e) => onChange({ ...o, stroke: e.target.checked ? '#c62828' : null })}
              />
            }
            label={t('Có viền')}
          />
          {o.stroke !== null && (
            <ColorPicker label={t('Màu viền')} value={o.stroke} onChange={(stroke) => onChange({ ...o, stroke })} />
          )}
        </>
      )}
      {o.kind === 'check' && <ColorPicker label={t('Màu')} value={o.color} onChange={(color) => onChange({ ...o, color })} />}
      <Typography variant="body2" color="text.secondary">
        {t('Kéo để di chuyển, kéo nút tròn ở góc để đổi kích thước. Phím mũi tên để dịch từng chút.')}
      </Typography>
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
        {onDuplicate && (
          <Button
            variant="outlined"
            startIcon={<ContentCopyIcon />}
            onClick={() => onDuplicate({ ...o, id: newId(), x: o.x + 12, y: o.y + 12 } as EditObject)}
          >
            {t('Nhân bản')}
          </Button>
        )}
        <Button variant="outlined" color="error" startIcon={<DeleteIcon />} onClick={onDelete}>
          {t('Xoá')}
        </Button>
      </Stack>
    </Stack>
  )
}

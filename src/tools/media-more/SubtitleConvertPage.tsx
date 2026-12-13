import { useMemo, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import DownloadIcon from '@mui/icons-material/Download'
import FolderOpenIcon from '@mui/icons-material/FolderOpen'
import CodeField from '../../components/CodeField.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { t } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'
import { adjust, decodeSubtitle, formatTimestamp, MIME, parseOffset, parseSubtitles, serialize, stripTags, type SubFormat } from './subtitles.ts'

const SAMPLE = `1
00:00:01,000 --> 00:00:03,500
<i>Ngày xửa ngày xưa,</i>
ở một ngôi làng nhỏ ven sông…

2
00:00:04,000 --> 00:00:06,200
có một cô bé tên là Tấm.

3
00:00:07,000 --> 00:00:09,800
Tấm hiền lành, chăm chỉ
và được mọi người yêu quý.
`

const FORMAT_LABEL: Record<SubFormat, string> = { srt: 'SRT', vtt: 'WebVTT', ass: 'ASS' }

/** Đổi khung hình/giây: phụ đề làm cho bản `from` fps, video đang xem là `to` fps → nhân thời gian với from/to */
const STRETCH = [
  { id: 'none', label: t('Không co giãn'), factor: 1 },
  { id: '23976-25', label: '23,976 → 25 fps', factor: 24000 / 1001 / 25 },
  { id: '25-23976', label: '25 → 23,976 fps', factor: 25 / (24000 / 1001) },
  { id: '24-25', label: '24 → 25 fps', factor: 24 / 25 },
  { id: '25-24', label: '25 → 24 fps', factor: 25 / 24 },
  { id: '23976-24', label: '23,976 → 24 fps', factor: 24000 / 1001 / 24 },
  { id: '24-23976', label: '24 → 23,976 fps', factor: 24 / (24000 / 1001) },
  { id: '2997-25', label: '29,97 → 25 fps', factor: 30000 / 1001 / 25 },
  { id: '25-2997', label: '25 → 29,97 fps', factor: 25 / (30000 / 1001) },
  { id: 'custom', label: t('Hệ số tuỳ chọn'), factor: 1 },
]

const ENCODINGS = [
  { id: 'windows-1258', label: t('Windows-1258 (tiếng Việt)') },
  { id: 'windows-1252', label: t('Windows-1252 (Tây Âu)') },
  { id: 'windows-1251', label: t('Windows-1251 (Cyrillic)') },
  { id: 'gbk', label: t('GBK (tiếng Trung giản thể)') },
  { id: 'big5', label: t('Big5 (tiếng Trung phồn thể)') },
  { id: 'shift_jis', label: t('Shift-JIS (tiếng Nhật)') },
  { id: 'euc-kr', label: t('EUC-KR (tiếng Hàn)') },
]

const PREVIEW_ROWS = 300
const NUDGES = [
  { ms: -1000, label: '−1s' },
  { ms: -100, label: '−0.1s' },
  { ms: 100, label: '+0.1s' },
  { ms: 1000, label: '+1s' },
]

const duration = (ms: number) => `${(ms / 1000).toFixed(3).replace(/\.?0+$/, '')} s`

export default function SubtitleConvertPage() {
  const [input, setInput] = useState('')
  const [fileName, setFileName] = useState('')
  const [encoding, setEncoding] = useState('windows-1258')
  const [bytes, setBytes] = useState<Uint8Array | null>(null)
  const [format, setFormat] = useState<SubFormat>('vtt')
  const [shiftText, setShiftText] = useState('0')
  const [stretch, setStretch] = useState('none')
  const [customFactor, setCustomFactor] = useState('1')
  const [strip, setStrip] = useState(false)
  const [cleanup, setCleanup] = useState(true)
  const fileRef = useRef<HTMLInputElement>(null)

  const parsed = useMemo(() => (input.trim() ? parseSubtitles(input) : null), [input])
  const shift = shiftText.trim() === '' ? 0 : parseOffset(shiftText)
  const factor =
    stretch === 'custom' ? Number(customFactor.replace(',', '.')) : (STRETCH.find((s) => s.id === stretch)?.factor ?? 1)
  const shiftError = Number.isNaN(shift)
  const factorError = !(factor > 0 && factor < 10)

  const result = useMemo(() => {
    if (!parsed || shiftError || factorError) return null
    return adjust(parsed.cues, { shift, factor, stripTags: strip, cleanup })
  }, [parsed, shift, factor, strip, cleanup, shiftError, factorError])
  const output = result ? serialize(result.cues, format) : ''

  const open = async (file: File | undefined) => {
    if (!file) return
    const b = new Uint8Array(await file.arrayBuffer())
    setBytes(b)
    setFileName(file.name)
    const text = decodeSubtitle(b, encoding)
    setInput(text)
    // Đang xuất trùng định dạng gốc thì gợi ý định dạng còn lại
    const src = parseSubtitles(text).format
    if (src === format) setFormat(src === 'srt' ? 'vtt' : 'srt')
  }

  const nudge = (ms: number) => {
    const cur = Number.isNaN(shift) ? 0 : shift
    setShiftText(String(cur + ms))
  }

  const base = fileName ? fileName.replace(/\.[^.]+$/, '') : 'phu-de'
  const outName = `${base}${shift !== 0 || factor !== 1 ? '-chinh' : ''}.${format}`

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Đổi & chỉnh phụ đề SRT/VTT')}
        description={t('Chuyển phụ đề giữa SRT, WebVTT và ASS; dời toàn bộ thời gian sớm/muộn, co giãn khi lệch khung hình/giây (23,976 ↔ 25), đánh lại số thứ tự, bỏ thẻ HTML.')}
      />

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' } }}>
        <CodeField
          label={fileName ? t('Phụ đề gốc — {name}', { name: fileName }) : t('Phụ đề gốc')}
          value={input}
          onChange={(v) => {
            setInput(v)
            setBytes(null)
          }}
          placeholder={t('Dán nội dung file .srt, .vtt hoặc .ass vào đây, hoặc bấm “Mở file”.')}
          minRows={14}
          maxRows={24}
          noWrap
          actions={
            <>
              <input
                ref={fileRef}
                type="file"
                hidden
                accept=".srt,.vtt,.ass,.ssa,.sub,.txt,text/vtt,application/x-subrip"
                onChange={(e) => {
                  void open(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              <Button size="small" startIcon={<FolderOpenIcon fontSize="small" />} onClick={() => fileRef.current?.click()}>
                {t('Mở file')}
              </Button>
              <Button
                size="small"
                onClick={() => {
                  setInput(SAMPLE)
                  setFileName('')
                  setBytes(null)
                }}
              >
                {t('Dán mẫu')}
              </Button>
            </>
          }
          helperText={
            parsed
              ? t('Nhận dạng: {format} · {count} câu', { format: FORMAT_LABEL[parsed.format], count: parsed.cues.length }) +
                (parsed.skipped ? ` · ${t('bỏ qua {count} khối không đọc được', { count: parsed.skipped })}` : '')
              : undefined
          }
          error={!!parsed && parsed.cues.length === 0}
        />
        <CodeField
          label={t('Kết quả ({format})', { format: FORMAT_LABEL[format] })}
          value={output}
          minRows={14}
          maxRows={24}
          noWrap
          actions={
            <Button
              size="small"
              startIcon={<DownloadIcon fontSize="small" />}
              disabled={!output}
              onClick={() => downloadText(format === 'srt' || format === 'ass' ? `﻿${output}` : output, outName, MIME[format])}
            >
              {t('Tải về')}
            </Button>
          }
        />
      </Box>

      {bytes && (
        <TextField
          select
          size="small"
          label={t('Bảng mã nếu file không phải UTF-8')}
          value={encoding}
          onChange={(e) => {
            setEncoding(e.target.value)
            setInput(decodeSubtitle(bytes, e.target.value))
          }}
          helperText={t('Chữ bị lỗi kiểu “Xin chÃ o” hay “Xin ch?o”? Thử đổi bảng mã. File UTF-8 luôn được đọc đúng.')}
          sx={{ maxWidth: 420 }}
        >
          {ENCODINGS.map((e) => (
            <MenuItem key={e.id} value={e.id}>
              {e.label}
            </MenuItem>
          ))}
        </TextField>
      )}

      <Section title={t('Tuỳ chỉnh')}>
        <Stack spacing={2.5}>
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {t('Định dạng xuất')}
            </Typography>
            <ToggleButtonGroup
              exclusive
              color="primary"
              size="small"
              value={format}
              onChange={(_, v: SubFormat | null) => v && setFormat(v)}
              aria-label={t('Định dạng xuất')}
            >
              <ToggleButton value="srt" sx={{ px: 2 }}>SRT</ToggleButton>
              <ToggleButton value="vtt" sx={{ px: 2 }}>WebVTT</ToggleButton>
              <ToggleButton value="ass" sx={{ px: 2 }}>ASS</ToggleButton>
            </ToggleButtonGroup>
          </Box>

          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
            <Box>
              <TextField
                fullWidth
                size="small"
                label={t('Dời thời gian (mili-giây)')}
                value={shiftText}
                onChange={(e) => setShiftText(e.target.value)}
                error={shiftError}
                helperText={
                  shiftError
                    ? t('Nhập số mili-giây (vd -1500), số giây kèm “s” (vd 2.5s) hoặc 0:01.5')
                    : shift > 0
                      ? t('Phụ đề hiện muộn hơn {value}', { value: duration(shift) })
                      : shift < 0
                        ? t('Phụ đề hiện sớm hơn {value}', { value: duration(-shift) })
                        : t('Số dương = hiện muộn hơn, số âm = hiện sớm hơn')
                }
                slotProps={{ htmlInput: { inputMode: 'text', style: { fontFamily: MONO } } }}
              />
              <Stack direction="row" spacing={0.5} useFlexGap sx={{ mt: 1, flexWrap: 'wrap' }}>
                {NUDGES.map((n) => (
                  <Button key={n.ms} size="small" variant="outlined" onClick={() => nudge(n.ms)} sx={{ minWidth: 0, fontFamily: MONO }}>
                    {n.label}
                  </Button>
                ))}
                <Button size="small" color="inherit" onClick={() => setShiftText('0')}>
                  {t('Về 0')}
                </Button>
              </Stack>
            </Box>
            <Stack spacing={2}>
              <TextField
                select
                fullWidth
                size="small"
                label={t('Co giãn theo khung hình/giây')}
                value={stretch}
                onChange={(e) => setStretch(e.target.value)}
                helperText={t('Phụ đề khớp lúc đầu rồi lệch dần về cuối phim? Chọn fps của bản phụ đề → fps của video.')}
              >
                {STRETCH.map((s) => (
                  <MenuItem key={s.id} value={s.id}>
                    {s.label}
                  </MenuItem>
                ))}
              </TextField>
              {stretch === 'custom' && (
                <TextField
                  size="small"
                  label={t('Hệ số nhân thời gian')}
                  value={customFactor}
                  onChange={(e) => setCustomFactor(e.target.value)}
                  error={factorError}
                  helperText={factorError ? t('Số lớn hơn 0 và nhỏ hơn 10') : t('> 1 kéo dài, < 1 rút ngắn')}
                  slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                  sx={{ maxWidth: 240 }}
                />
              )}
            </Stack>
          </Box>

          <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <FormControlLabel
              control={<Switch checked={cleanup} onChange={(e) => setCleanup(e.target.checked)} />}
              label={t('Sắp xếp theo thời gian, bỏ câu rỗng')}
            />
            <FormControlLabel
              control={<Switch checked={strip} onChange={(e) => setStrip(e.target.checked)} />}
              label={t('Bỏ thẻ định dạng (<i>, <font>, {\\an8}…)')}
            />
          </Stack>
          <Typography variant="caption" color="text.secondary">
            {t('SRT xuất ra luôn được đánh số lại 1, 2, 3… liên tục. Câu rơi hẳn về trước 0:00 sau khi dời sẽ bị bỏ.')}
          </Typography>
          {result && result.dropped > 0 && (
            <Alert severity="info">{t('Đã bỏ {count} câu (rỗng, thời lượng bằng 0 hoặc nằm trước 0:00).', { count: result.dropped })}</Alert>
          )}
        </Stack>
      </Section>

      {result && result.cues.length > 0 && (
        <Section title={t('Xem trước ({count} câu)', { count: result.cues.length })}>
          <TableContainer sx={{ maxHeight: 480 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>#</TableCell>
                  <TableCell>{t('Bắt đầu')}</TableCell>
                  <TableCell>{t('Kết thúc')}</TableCell>
                  <TableCell>{t('Thời lượng')}</TableCell>
                  <TableCell>{t('Nội dung')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {result.cues.slice(0, PREVIEW_ROWS).map((c, i) => {
                  const overlap = i > 0 && c.start < result.cues[i - 1].end
                  return (
                    <TableRow key={i} hover>
                      <TableCell sx={{ fontVariantNumeric: 'tabular-nums', color: 'text.secondary' }}>{i + 1}</TableCell>
                      <TableCell sx={{ fontFamily: MONO, whiteSpace: 'nowrap', color: overlap ? 'warning.main' : undefined }}>
                        {formatTimestamp(c.start)}
                      </TableCell>
                      <TableCell sx={{ fontFamily: MONO, whiteSpace: 'nowrap' }}>{formatTimestamp(c.end)}</TableCell>
                      <TableCell sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{duration(c.end - c.start)}</TableCell>
                      <TableCell sx={{ whiteSpace: 'pre-line', minWidth: 200 }}>{stripTags(c.text)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
          {result.cues.length > PREVIEW_ROWS && (
            <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
              {t('Chỉ hiện {shown} câu đầu — file tải về có đủ {count} câu.', { shown: PREVIEW_ROWS, count: result.cues.length })}
            </Typography>
          )}
        </Section>
      )}
    </Stack>
  )
}

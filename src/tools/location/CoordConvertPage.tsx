import { useState } from 'react'
import InputAdornment from '@mui/material/InputAdornment'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import CopyButton from '../../components/CopyButton.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import {
  formatDDM,
  formatDecimal,
  formatDMS,
  formatUTM,
  geohashDecode,
  geohashEncode,
  parseLatLng,
  parseUTM,
  plusCodeDecode,
  plusCodeEncode,
  toUTM,
  utmDefined,
  type LatLng,
} from './geo.ts'
import { MONO } from '../../theme.ts'

type FieldId = 'dd' | 'dms' | 'ddm' | 'utm' | 'geohash' | 'plus'

interface FieldDef {
  id: FieldId
  label: string
  hint: string
  /** '' khi định dạng không áp dụng cho điểm này */
  format: (p: LatLng) => string
  parse: (text: string) => LatLng | null
  bad: string
}

const FIELDS: FieldDef[] = [
  {
    id: 'dd',
    label: 'Độ thập phân (DD)',
    hint: 'Vĩ độ, kinh độ — số âm là Nam / Tây',
    format: (p) => formatDecimal(p),
    parse: parseLatLng,
    bad: 'Cần “vĩ độ, kinh độ” với vĩ độ −90…90 và kinh độ −180…180, vd 48.8584, 2.2945',
  },
  {
    id: 'dms',
    label: 'Độ – phút – giây (DMS)',
    hint: 'vd 48°51\'30.24"N 2°17\'40.20"E',
    format: (p) => formatDMS(p),
    parse: parseLatLng,
    bad: 'Không đọc được — vd 48°51\'30.24"N 2°17\'40.20"E (phút, giây phải nhỏ hơn 60)',
  },
  {
    id: 'ddm',
    label: 'Độ – phút thập phân (DDM)',
    hint: "vd 48°51.5040'N 2°17.6700'E",
    format: (p) => formatDDM(p),
    parse: parseLatLng,
    bad: "Không đọc được — vd 48°51.5040'N 2°17.6700'E",
  },
  {
    id: 'utm',
    label: 'UTM (WGS-84)',
    hint: 'Múi + dải vĩ độ, hướng Đông, hướng Bắc (mét) — vd 31U 448252 5411955',
    format: (p) => (utmDefined(p) ? formatUTM(toUTM(p)) : ''),
    parse: parseUTM,
    bad: 'Cần dạng “31U 448252 5411955”: múi 1–60, chữ dải vĩ độ C–X, hướng Đông 100000–900000',
  },
  {
    id: 'geohash',
    label: 'Geohash',
    hint: 'Nhập geohash sẽ lấy tâm của ô',
    format: (p) => geohashEncode(p, 10),
    parse: geohashDecode,
    bad: 'Geohash chỉ gồm 0–9 và b–z (trừ a, i, l, o), tối đa 12 ký tự',
  },
  {
    id: 'plus',
    label: 'Plus Code (Open Location Code)',
    hint: 'Mã đầy đủ, vd 8FW4V75V+9R — nhập mã sẽ lấy tâm của ô',
    format: plusCodeEncode,
    parse: plusCodeDecode,
    bad: 'Cần mã đầy đủ dạng 8 ký tự + “+” + ít nhất 2 ký tự, vd 8FW4V75V+9R (mã rút gọn kèm tên thành phố không dùng được)',
  },
]

export default function CoordConvertPage() {
  const [point, setPoint] = useState<LatLng>({ lat: 48.8584, lng: 2.2945 })
  // Ô đang gõ giữ nguyên chữ người dùng nhập; các ô khác hiển thị theo `point`
  const [draft, setDraft] = useState<{ id: FieldId; text: string } | null>(null)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="Đổi toạ độ"
        description="Đổi qua lại giữa độ thập phân, độ-phút-giây, UTM, Geohash và Plus Code (hệ WGS-84). Sửa ô nào, các ô khác đổi theo."
      />
      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2.5}>
          {FIELDS.map((f) => {
            const editing = draft?.id === f.id
            const formatted = f.format(point)
            const invalid = editing && draft.text.trim() !== '' && !f.parse(draft.text)
            const outOfRange = !editing && formatted === ''
            return (
              <TextField
                key={f.id}
                label={f.label}
                fullWidth
                value={editing ? draft.text : formatted}
                error={invalid}
                helperText={
                  invalid ? f.bad : outOfRange ? 'UTM chỉ định nghĩa cho vĩ độ từ 80° Nam đến 84° Bắc — điểm này nằm ngoài.' : f.hint
                }
                onChange={(e) => {
                  const text = e.target.value
                  setDraft({ id: f.id, text })
                  const p = f.parse(text)
                  if (p) setPoint(p)
                }}
                onBlur={() => !invalid && setDraft(null)}
                slotProps={{
                  htmlInput: {
                    spellCheck: false,
                    'data-field': f.id,
                    style: { fontFamily: MONO },
                  },
                  input: {
                    endAdornment: (
                      <InputAdornment position="end">
                        <CopyButton text={formatted} />
                      </InputAdornment>
                    ),
                  },
                }}
              />
            )
          })}
        </Stack>
      </Paper>
    </Stack>
  )
}

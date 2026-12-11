import type { FormatId } from './convert.ts'

const JSON_SAMPLE = `[
  {
    "id": 1,
    "ten": "Nguyễn Văn An",
    "email": "an@example.com",
    "dia_chi": { "thanh_pho": "Hà Nội", "ma_buu_chinh": "100000" },
    "the": ["khách quen", "VIP"],
    "hoat_dong": true
  },
  {
    "id": 2,
    "ten": "Trần Thị Bình",
    "email": "binh@example.com",
    "dia_chi": { "thanh_pho": "Đà Nẵng", "ma_buu_chinh": "550000" },
    "the": ["mới"],
    "hoat_dong": false
  }
]`

const XML_SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<thu_vien ten="Thư viện Hà Nội">
  <sach id="1" con_hang="true">
    <ten>Dế Mèn phiêu lưu ký</ten>
    <tac_gia>Tô Hoài</tac_gia>
    <gia don_vi="VND">45000</gia>
  </sach>
  <sach id="2" con_hang="false">
    <ten>Số đỏ &amp; những truyện khác</ten>
    <tac_gia>Vũ Trọng Phụng</tac_gia>
    <gia don_vi="VND">60000</gia>
  </sach>
</thu_vien>`

const YAML_SAMPLE = `# Cấu hình mẫu
ten: Internet Stuff
phien_ban: 1.2
cong_khai: true
tac_gia:
  ten: Nguyễn Văn A
  email: null
may_chu:
  - ten: web-1
    cong: 8080
    vung: Hà Nội
  - ten: web-2
    cong: 8081
    vung: Đà Nẵng
mo_ta: |
  Dòng một
  Dòng hai
`

const CSV_SAMPLE = `id,ten,email,dia_chi.thanh_pho,ghi_chu
1,Nguyễn Văn An,an@example.com,Hà Nội,"Thích ""cà phê"", trà"
2,Trần Thị Bình,binh@example.com,Đà Nẵng,"Ghi chú
hai dòng"
3,Lê Cường,cuong@example.com,Huế,
`

const TSV_SAMPLE = `id\tten\tthanh_pho\tdiem
1\tNguyễn Văn An\tHà Nội\t8.5
2\tTrần Thị Bình\tĐà Nẵng\t9
3\tLê Cường\tHuế\t7.25
`

const STRING_SAMPLE = String.raw`"{\"ten\":\"Nguyễn Văn An\",\"tuoi\":30,\"ghi_chu\":\"Dòng một\\nDòng hai\"}"`

export const SAMPLES: Record<FormatId, string> = {
  json: JSON_SAMPLE,
  xml: XML_SAMPLE,
  yaml: YAML_SAMPLE,
  csv: CSV_SAMPLE,
  tsv: TSV_SAMPLE,
  string: STRING_SAMPLE,
  html: '',
}

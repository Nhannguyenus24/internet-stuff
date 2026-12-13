import { useMemo, useState } from 'react'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Select from '@mui/material/Select'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import { format, type KeywordCase, type SqlLanguage } from 'sql-formatter'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { formatBytes } from '../../lib/format.ts'
import { IoPanel } from '../code/parts.tsx'
import { byteLength } from '../code/util.ts'
import { minifySql } from './sqlMinify.ts'

const DIALECTS: { id: SqlLanguage; label: string }[] = [
  { id: 'sql', label: t('SQL chuẩn (ANSI)') },
  { id: 'mysql', label: 'MySQL' },
  { id: 'mariadb', label: 'MariaDB' },
  { id: 'postgresql', label: 'PostgreSQL' },
  { id: 'transactsql', label: 'SQL Server (T-SQL)' },
  { id: 'plsql', label: 'Oracle PL/SQL' },
  { id: 'sqlite', label: 'SQLite' },
  { id: 'bigquery', label: 'Google BigQuery' },
  { id: 'snowflake', label: 'Snowflake' },
  { id: 'redshift', label: 'Amazon Redshift' },
  { id: 'duckdb', label: 'DuckDB' },
  { id: 'clickhouse', label: 'ClickHouse' },
  { id: 'spark', label: 'Spark SQL' },
  { id: 'hive', label: 'Hive' },
  { id: 'trino', label: 'Trino / Presto' },
  { id: 'db2', label: 'IBM Db2' },
  { id: 'db2i', label: 'IBM Db2 for i' },
  { id: 'singlestoredb', label: 'SingleStoreDB' },
  { id: 'tidb', label: 'TiDB' },
  { id: 'n1ql', label: 'Couchbase N1QL' },
]

/** Phương ngữ dùng `#` làm chú thích và `\` làm ký tự thoát trong chuỗi */
const HASH_COMMENTS = new Set<SqlLanguage>(['mysql', 'mariadb', 'bigquery', 'singlestoredb', 'tidb'])
const BACKSLASH = new Set<SqlLanguage>(['mysql', 'mariadb', 'bigquery', 'spark', 'hive', 'singlestoredb', 'tidb', 'clickhouse', 'n1ql'])

const SAMPLE = `-- Doanh thu theo khách hàng trong năm 2024
select c.id, c.ho_ten, count(o.id) as so_don, sum(o.tong_tien) as doanh_thu
from khach_hang c left join don_hang o on o.khach_hang_id = c.id and o.trang_thai <> 'huy'
where o.ngay_dat between '2024-01-01' and '2024-12-31' and c.thanh_pho in ('Hà Nội', 'TP. Hồ Chí Minh')
group by c.id, c.ho_ten having sum(o.tong_tien) > 1000000 order by doanh_thu desc limit 20;
update san_pham set gia = gia * 1.1, cap_nhat_luc = now() where danh_muc_id = 3;`

type Mode = 'format' | 'minify'
type Indent = '2' | '4' | 'tab'

export default function SqlFormatterPage() {
  const [input, setInput] = useState('')
  const [mode, setMode] = useState<Mode>('format')
  const [dialect, setDialect] = useState<SqlLanguage>('sql')
  const [keywordCase, setKeywordCase] = useState<KeywordCase>('upper')
  const [indent, setIndent] = useState<Indent>('2')
  const [tabular, setTabular] = useState(false)
  const [dense, setDense] = useState(false)

  const { output, error } = useMemo(() => {
    if (!input.trim()) return { output: '', error: '' }
    try {
      if (mode === 'minify') {
        return {
          output: minifySql(input, { hashComments: HASH_COMMENTS.has(dialect), backslashEscapes: BACKSLASH.has(dialect), keepHints: true }),
          error: '',
        }
      }
      return {
        output: format(input, {
          language: dialect,
          keywordCase,
          dataTypeCase: keywordCase,
          functionCase: keywordCase,
          tabWidth: indent === '4' ? 4 : 2,
          useTabs: indent === 'tab',
          indentStyle: tabular ? 'tabularLeft' : 'standard',
          denseOperators: dense,
          linesBetweenQueries: 1,
        }),
        error: '',
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      return { output: '', error: t('Không định dạng được: {message}', { message }) }
    }
  }, [input, mode, dialect, keywordCase, indent, tabular, dense])

  const before = byteLength(input)
  const after = byteLength(output)

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('SQL Formatter')}
        description={t('Làm đẹp câu SQL theo đúng phương ngữ — MySQL, PostgreSQL, SQL Server, Oracle, SQLite, BigQuery… — hoặc rút gọn về một dòng.')}
      />

      <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 } }}>
        <Stack spacing={2}>
          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
            <ToggleButtonGroup
              exclusive
              color="primary"
              value={mode}
              aria-label={t('Chế độ')}
              onChange={(_, v: Mode | null) => v && setMode(v)}
            >
              <ToggleButton value="format" sx={{ px: 2 }}>
                {t('Làm đẹp')}
              </ToggleButton>
              <ToggleButton value="minify" sx={{ px: 2 }}>
                {t('Rút gọn')}
              </ToggleButton>
            </ToggleButtonGroup>
            <FormControl size="small" sx={{ minWidth: 220 }}>
              <InputLabel id="sql-dialect">{t('Phương ngữ SQL')}</InputLabel>
              <Select labelId="sql-dialect" label={t('Phương ngữ SQL')} value={dialect} onChange={(e) => setDialect(e.target.value as SqlLanguage)}>
                {DIALECTS.map((d) => (
                  <MenuItem key={d.id} value={d.id}>
                    {d.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
          {mode === 'format' && (
            <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel id="sql-case">{t('Chữ hoa / thường từ khoá')}</InputLabel>
                <Select
                  labelId="sql-case"
                  label={t('Chữ hoa / thường từ khoá')}
                  value={keywordCase}
                  onChange={(e) => setKeywordCase(e.target.value as KeywordCase)}
                >
                  <MenuItem value="upper">{t('VIẾT HOA (SELECT)')}</MenuItem>
                  <MenuItem value="lower">{t('viết thường (select)')}</MenuItem>
                  <MenuItem value="preserve">{t('Giữ nguyên')}</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel id="sql-indent">{t('Thụt lề')}</InputLabel>
                <Select labelId="sql-indent" label={t('Thụt lề')} value={indent} onChange={(e) => setIndent(e.target.value as Indent)}>
                  <MenuItem value="2">{t('2 dấu cách')}</MenuItem>
                  <MenuItem value="4">{t('4 dấu cách')}</MenuItem>
                  <MenuItem value="tab">{t('Tab')}</MenuItem>
                </Select>
              </FormControl>
              <FormControlLabel control={<Switch checked={tabular} onChange={(e) => setTabular(e.target.checked)} />} label={t('Canh cột từ khoá')} />
              <FormControlLabel control={<Switch checked={dense} onChange={(e) => setDense(e.target.checked)} />} label={t('Bỏ dấu cách quanh toán tử')} />
            </Stack>
          )}
        </Stack>
      </Paper>

      <IoPanel
        input={input}
        onInput={setInput}
        output={output}
        inputLabel="SQL"
        outputLabel={mode === 'format' ? t('SQL đã định dạng') : t('SQL đã rút gọn')}
        placeholder={t('Dán câu lệnh SQL vào đây…')}
        sample={SAMPLE}
        accept=".sql,text/plain"
        downloadName={mode === 'format' ? 'query.sql' : 'query.min.sql'}
        error={error || undefined}
        footer={output ? `${formatBytes(before)} → ${formatBytes(after)}` : undefined}
        noWrap={mode === 'format'}
      />
    </Stack>
  )
}

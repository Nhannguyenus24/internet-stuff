import { useDeferredValue, useMemo, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import CodeField from '../../components/CodeField.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { formatBytes } from '../../lib/format.ts'
import { countJson } from './analyze.ts'
import { jumpTo, MONO } from './helpers.ts'
import { byteLength, parse, parseValue, print, SAMPLE } from './lib.ts'
import { ErrorAlert, OpenFileButton } from './parts.tsx'

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h5" component="p" sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {typeof value === 'number' ? value.toLocaleString('vi-VN') : value}
      </Typography>
      {hint && (
        <Typography variant="body2" color="text.secondary" sx={{ fontFamily: MONO, overflowWrap: 'anywhere' }}>
          {hint}
        </Typography>
      )}
    </Paper>
  )
}

export default function JsonCounterPage() {
  const [input, setInput] = useState('')
  const wrap = useRef<HTMLDivElement>(null)
  const text = useDeferredValue(input)

  const result = useMemo(() => (text.trim() === '' ? null : parseValue(text)), [text])
  const counts = useMemo(() => (result?.ok ? countJson(result.value) : null), [result])
  const sizes = useMemo(() => {
    if (!result?.ok) return null
    const ast = parse(text)
    return { raw: byteLength(text), min: ast.ok ? byteLength(print(ast.ast, '', false)) : 0, lines: text.split('\n').length }
  }, [result, text])

  return (
    <Stack spacing={3}>
      <ToolHeader
        title="JSON Counter"
        description="Đếm mọi thứ trong một JSON: số khoá, số giá trị theo từng kiểu, độ sâu, mảng dài nhất, dung lượng."
      />
      <Box ref={wrap}>
        <CodeField
          label="JSON đầu vào"
          value={input}
          onChange={setInput}
          placeholder='{"a": [1, 2, 3]}'
          minRows={8}
          maxRows={16}
          noWrap
          error={result?.ok === false}
          actions={
            <>
              <Button size="small" onClick={() => setInput(SAMPLE)}>
                Dán mẫu
              </Button>
              <OpenFileButton accept=".json,.txt,application/json,text/plain" onText={setInput} />
            </>
          }
        />
      </Box>
      {result === null && <Alert severity="info">Dán JSON vào ô trên để đếm.</Alert>}
      {result?.ok === false && (
        <ErrorAlert text={text} error={result.error} onJump={() => jumpTo(wrap, result.error.offset)} />
      )}
      {counts && sizes && (
        <>
          <Box
            sx={{
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
            }}
          >
            <Stat label="Kiểu gốc" value={counts.rootType} />
            <Stat label="Tổng số khoá" value={counts.keys} hint={`${counts.uniqueKeys.toLocaleString('vi-VN')} tên khác nhau`} />
            <Stat label="Độ sâu lồng nhau" value={counts.depth} />
            <Stat label="Dung lượng" value={formatBytes(sizes.raw)} hint={`thu gọn: ${formatBytes(sizes.min)} · ${sizes.lines.toLocaleString('vi-VN')} dòng`} />
            <Stat label="Đối tượng" value={counts.objects} />
            <Stat label="Mảng" value={counts.arrays} hint={`${counts.arrayItems.toLocaleString('vi-VN')} phần tử`} />
            <Stat label="Chuỗi" value={counts.strings} />
            <Stat label="Số" value={counts.numbers} />
            <Stat label="Boolean" value={counts.booleans} />
            <Stat label="Null" value={counts.nulls} />
            <Stat label="Giá trị rỗng" value={counts.emptyValues} hint={'null, "", [], {}'} />
            {counts.longestArray && counts.arrays > 0 && (
              <Stat label="Mảng dài nhất" value={counts.longestArray.length} hint={counts.longestArray.path} />
            )}
            {counts.longestString && (
              <Stat label="Chuỗi dài nhất (ký tự)" value={counts.longestString.length} hint={counts.longestString.path} />
            )}
          </Box>
          {counts.topKeys.length > 0 && (
            <Box>
              <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
                Khoá xuất hiện nhiều nhất
              </Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Tên khoá</TableCell>
                      <TableCell align="right">Số lần</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {counts.topKeys.map((k) => (
                      <TableRow key={k.key}>
                        <TableCell sx={{ fontFamily: MONO, overflowWrap: 'anywhere' }}>{k.key}</TableCell>
                        <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                          {k.count.toLocaleString('vi-VN')}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}
        </>
      )}
    </Stack>
  )
}

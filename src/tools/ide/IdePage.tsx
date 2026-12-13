import { useEffect, useMemo, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import ListSubheader from '@mui/material/ListSubheader'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import StopIcon from '@mui/icons-material/Stop'
import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import DownloadIcon from '@mui/icons-material/Download'
import FolderZipIcon from '@mui/icons-material/FolderZip'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import EditIcon from '@mui/icons-material/Edit'
import MenuBookIcon from '@mui/icons-material/MenuBook'
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep'
import TextIncreaseIcon from '@mui/icons-material/TextIncrease'
import TextDecreaseIcon from '@mui/icons-material/TextDecrease'
import PublicIcon from '@mui/icons-material/Public'
import { strToU8, zipSync } from 'fflate'
import ToolHeader from '../../components/ToolHeader.tsx'
import CopyButton from '../../components/CopyButton.tsx'
import { downloadBlob, downloadText } from '../../lib/download.ts'
import { t } from '../../i18n/index.ts'
import CodeEditor from './CodeEditor.tsx'
import { EXAMPLES, infoOf, LANGS, langOf, OPEN_ACCEPT, type Lang } from './langs.ts'
import {
  downloadName,
  isOnline,
  PYODIDE_VERSION,
  REMOTE_LIMIT_MS,
  runCode,
  TIME_LIMIT_MS,
  type CEngine,
  type OutKind,
  type RunHandle,
} from './runner.ts'

const STORE = 'ide-project-v1'
const MAX_LINES = 5000

interface FileItem {
  id: string
  name: string
  content: string
}

interface Project {
  files: FileItem[]
  active: string
  stdin: string
  fontSize: number
  /** C/C++: thông dịch trên máy hay GCC thật (online) */
  cEngine: CEngine
}

interface Line {
  kind: OutKind
  text: string
}

const uid = () => Math.random().toString(36).slice(2, 10)

function defaultProject(): Project {
  const ex = EXAMPLES.python[0]
  const id = uid()
  return { files: [{ id, name: 'main.py', content: ex.code }], active: id, stdin: '', fontSize: 15, cEngine: 'local' }
}

function loadProject(): Project {
  try {
    const p = JSON.parse(localStorage.getItem(STORE) ?? '') as Project
    if (Array.isArray(p.files) && p.files.length && p.files.every((f) => typeof f.name === 'string')) {
      if (!p.files.some((f) => f.id === p.active)) p.active = p.files[0].id
      return {
        ...p,
        stdin: typeof p.stdin === 'string' ? p.stdin : '',
        fontSize: Number(p.fontSize) || 15,
        cEngine: p.cEngine === 'gcc' ? 'gcc' : 'local',
      }
    }
  } catch {
    // dự án mới
  }
  return defaultProject()
}

const validName = (name: string) => /^[\w.\- ]{1,60}$/u.test(name) && !/^\.+$/.test(name)

const fmtMs = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`)

export default function IdePage() {
  const [project, setProject] = useState<Project>(loadProject)
  const [lines, setLines] = useState<Line[]>([])
  const [running, setRunning] = useState(false)
  const [panel, setPanel] = useState<'console' | 'stdin'>('console')
  const [newOpen, setNewOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [rename, setRename] = useState<FileItem | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [exMenu, setExMenu] = useState<HTMLElement | null>(null)
  const handle = useRef<RunHandle | null>(null)
  const consoleRef = useRef<HTMLDivElement | null>(null)
  const fileInput = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(STORE, JSON.stringify(project))
      } catch {
        // đầy bộ nhớ / chế độ riêng tư
      }
    }, 300)
    return () => clearTimeout(id)
  }, [project])
  useEffect(() => () => handle.current?.stop(), [])

  // tự cuộn console xuống cuối
  useEffect(() => {
    const el = consoleRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [lines])

  const active = project.files.find((f) => f.id === project.active) ?? project.files[0]
  const lang = langOf(active.name)

  const update = (patch: Partial<Project>) => setProject((p) => ({ ...p, ...patch }))
  const setContent = (content: string) =>
    setProject((p) => ({ ...p, files: p.files.map((f) => (f.id === p.active ? { ...f, content } : f)) }))

  const emit = (kind: OutKind, text: string, raw?: boolean) =>
    setLines((prev) => {
      let next: Line[]
      if (raw) {
        // luồng ký tự (C/C++): nối vào dòng cuối cho đến khi gặp xuống dòng
        next = [...prev]
        const parts = text.split('\n')
        const last = next.at(-1)
        if (last && last.kind === kind && !last.text.endsWith('\n')) {
          next[next.length - 1] = { kind, text: last.text + parts[0] }
        } else next.push({ kind, text: parts[0] })
        for (const p of parts.slice(1)) next.push({ kind, text: p })
        if (next.at(-1)?.text === '') next.pop()
      } else
        next = [
          ...prev,
          ...text
            .replace(/\n$/, '')
            .split('\n')
            .map((l) => ({ kind, text: l })),
        ]
      return next.length > MAX_LINES ? next.slice(-MAX_LINES) : next
    })

  const run = () => {
    if (running || !lang) return
    const online = isOnline(lang, project.cEngine)
    const localC = (lang === 'c' || lang === 'cpp') && !online
    let libError = false
    const out: typeof emit = (kind, text, raw) => {
      if (
        localC &&
        kind === 'err' &&
        /library|not (supported|defined|implemented)|unknown type|is not a type/i.test(text)
      )
        libError = true
      emit(kind, text, raw)
    }
    setPanel('console')
    const label = localC
      ? `${infoOf(lang).label} · ${t('trên máy, cơ bản')}`
      : online && (lang === 'c' || lang === 'cpp')
        ? `${infoOf(lang).label} · GCC`
        : infoOf(lang).label
    setLines([{ kind: 'sys', text: `▶ ${t('Chạy {file}', { file: active.name })} (${label})` }])
    setRunning(true)
    const h = runCode(
      lang,
      project.files.map((f) => ({ name: f.name, content: f.content })),
      active.name,
      project.stdin,
      out,
      {
        compiling: (file) => t('Đang biên dịch {file}…', { file }),
        compiled: (ms) => t('Biên dịch xong ({time}).', { time: fmtMs(ms) }),
        loading: (what, size) => t('Đang tải {what} ({size}) — chỉ lần đầu…', { what, size }),
        ready: (what, ms) => t('{what} đã sẵn sàng ({time}).', { what, time: fmtMs(ms) }),
        packages: (list) => t('Đã tải thêm gói: {list}', { list }),
        remoteSending: (compiler) => t('Đang gửi code tới wandbox.org để biên dịch ({compiler})…', { compiler }),
        remoteBusy: t('Máy chủ biên dịch đang bận, thử lại…'),
        remoteRateLimited: t('Máy chủ biên dịch đang nhận quá nhiều yêu cầu. Đợi một lát rồi chạy lại.'),
        remoteFailed: (msg) => t('Không kết nối được máy chủ biên dịch: {msg}', { msg }),
        remoteNoCompiler: t('Máy chủ biên dịch hiện không có trình biên dịch cho ngôn ngữ này.'),
        signal: (sig) => t('Chương trình bị dừng bởi tín hiệu {sig}.', { sig }),
        sql: {
          rows: t('({n} dòng)'),
          shown: t('— hiện {n} dòng đầu'),
          changed: t('{n} dòng bị thay đổi.'),
        },
      },
      project.cEngine,
    )
    handle.current = h
    void h.done.then((r) => {
      handle.current = null
      setRunning(false)
      if (r.stopped === 'timeout')
        emit(
          'err',
          t('Hết thời gian ({sec} giây) — chương trình bị dừng. Có vòng lặp vô hạn không?', {
            sec: (online ? REMOTE_LIMIT_MS : TIME_LIMIT_MS) / 1000,
          }),
        )
      else if (r.stopped === 'user') emit('sys', t('■ Đã dừng chương trình.'))
      else emit('sys', t('Chương trình kết thúc với mã {code} sau {time}.', { code: r.code ?? 0, time: fmtMs(r.ms) }))
      if (libError)
        emit(
          'sys',
          t(
            'Mẹo: chế độ “trên máy” chỉ có một phần thư viện chuẩn. Chuyển sang “GCC (online)” ở dưới khung code để chạy đầy đủ.',
          ),
        )
    })
  }
  const stop = () => handle.current?.stop()

  const downloadCurrent = () =>
    downloadText(
      active.content,
      downloadName(active.name, lang),
      `${lang ? infoOf(lang).mime : 'text/plain'};charset=utf-8`,
    )
  const downloadZip = () => {
    const zip = zipSync(Object.fromEntries(project.files.map((f) => [f.name, strToU8(f.content)])))
    downloadBlob(new Blob([zip as BlobPart], { type: 'application/zip' }), 'project.zip')
  }

  // phím tắt toàn trang: Ctrl/Cmd+S tải file đang mở
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        downloadCurrent()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const uniqueName = (name: string, files = project.files) => {
    if (!files.some((f) => f.name === name)) return name
    const m = /^(.*?)(\.[^.]*)?$/.exec(name)!
    for (let i = 2; ; i++) {
      const n = `${m[1]}${i}${m[2] ?? ''}`
      if (!files.some((f) => f.name === n)) return n
    }
  }

  const addFile = (name: string, content: string) => {
    const id = uid()
    setProject((p) => ({ ...p, files: [...p.files, { id, name: uniqueName(name, p.files), content }], active: id }))
  }

  const createFromLang = (l: Lang) => {
    addFile(infoOf(l).file, EXAMPLES[l][0].code)
    setNewOpen(false)
  }

  const closeFile = (id: string) => {
    const f = project.files.find((x) => x.id === id)
    if (!f) return
    if (
      f.content.trim() &&
      !window.confirm(t('Đóng và xoá file "{name}"? Nội dung chưa tải về sẽ mất.', { name: f.name }))
    )
      return
    setProject((p) => {
      const files = p.files.filter((x) => x.id !== id)
      if (!files.length) return defaultProject()
      return {
        ...p,
        files,
        active: p.active === id ? files[Math.max(0, p.files.findIndex((x) => x.id === id) - 1)].id : p.active,
      }
    })
  }

  const openFiles = async (list: FileList | null) => {
    if (!list) return
    for (const file of Array.from(list).slice(0, 20)) {
      if (file.size > 1_000_000) {
        window.alert(t('File "{name}" lớn quá (tối đa 1 MB).', { name: file.name }))
        continue
      }
      addFile(file.name.replace(/[^\w.\- ]/gu, '_'), await file.text())
    }
  }

  const loadExample = (l: Lang, exId: string) => {
    const ex = EXAMPLES[l].find((e) => e.id === exId)!
    setExMenu(null)
    if (langOf(active.name) === l) {
      if (
        active.content.trim() &&
        active.content !== ex.code &&
        !window.confirm(t('Thay nội dung file đang mở bằng ví dụ?'))
      )
        return
      // đổi id để editor nạp lại nội dung mới
      setProject((p) => {
        const id = uid()
        return {
          ...p,
          files: p.files.map((f) => (f.id === p.active ? { ...f, id, content: ex.code } : f)),
          active: id,
          stdin: ex.stdin ?? p.stdin,
        }
      })
    } else {
      setProject((p) => {
        const id = uid()
        return {
          ...p,
          files: [...p.files, { id, name: uniqueName(infoOf(l).file, p.files), content: ex.code }],
          active: id,
          stdin: ex.stdin ?? p.stdin,
        }
      })
    }
  }

  const output = useMemo(
    () =>
      lines
        .filter((l) => l.kind !== 'sys')
        .map((l) => l.text)
        .join('\n'),
    [lines],
  )
  const renameError =
    rename && renameValue !== rename.name
      ? !validName(renameValue)
        ? t('Tên chỉ gồm chữ, số, dấu chấm, gạch ngang, gạch dưới, khoảng trắng.')
        : project.files.some((f) => f.name === renameValue && f.id !== rename.id)
          ? t('Đã có file trùng tên.')
          : ''
      : ''

  const toolbarBtn = { minHeight: 40 }

  return (
    <Stack spacing={2}>
      <ToolHeader title={t('IDE trực tuyến')} privacy={false} />

      {/* thanh công cụ */}
      <Paper variant="outlined" sx={{ p: 1, display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
        {running ? (
          <Button
            variant="contained"
            color="error"
            startIcon={<StopIcon />}
            onClick={stop}
            sx={{ ...toolbarBtn, fontWeight: 800 }}
          >
            {t('Dừng')}
          </Button>
        ) : (
          <Tooltip
            title={
              lang
                ? 'Ctrl/⌘ + Enter'
                : t('File này không chạy được — đổi đuôi file theo ngôn ngữ (vd. .py, .js, .java)')
            }
          >
            <span>
              <Button
                variant="contained"
                color="success"
                startIcon={<PlayArrowIcon />}
                onClick={run}
                disabled={!lang}
                sx={{ ...toolbarBtn, fontWeight: 800, px: 2.5 }}
              >
                {t('Chạy')}
              </Button>
            </span>
          </Tooltip>
        )}
        <Divider flexItem orientation="vertical" />
        <Button startIcon={<AddIcon />} onClick={() => setNewOpen(true)} sx={toolbarBtn}>
          {t('File mới')}
        </Button>
        <Button startIcon={<UploadFileIcon />} onClick={() => fileInput.current?.click()} sx={toolbarBtn}>
          {t('Mở file')}
        </Button>
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          accept={OPEN_ACCEPT}
          onChange={(e) => {
            void openFiles(e.target.files)
            e.target.value = ''
          }}
        />
        <Button startIcon={<MenuBookIcon />} onClick={(e) => setExMenu(e.currentTarget)} sx={toolbarBtn}>
          {t('Ví dụ')}
        </Button>
        <Menu anchorEl={exMenu} open={!!exMenu} onClose={() => setExMenu(null)}>
          {lang && <ListSubheader>{infoOf(lang).label}</ListSubheader>}
          {lang &&
            EXAMPLES[lang].map((ex) => (
              <MenuItem key={`${lang}-${ex.id}`} onClick={() => loadExample(lang, ex.id)} sx={{ pl: 3 }}>
                {ex.title}
              </MenuItem>
            ))}
          <ListSubheader>Language</ListSubheader>
          {LANGS.filter((l) => l.id !== lang).map((l) => (
            <MenuItem key={l.id} onClick={() => loadExample(l.id, EXAMPLES[l.id][0].id)} sx={{ pl: 3 }}>
              {l.label}
              {l.where === 'online' && (
                <Box component="span" sx={{ ml: 1, color: 'text.secondary', fontSize: '0.8125rem' }}>
                  🌐
                </Box>
              )}
            </MenuItem>
          ))}
        </Menu>
        <Divider flexItem orientation="vertical" />
        <Tooltip title="Ctrl/⌘ + S">
          <Button startIcon={<DownloadIcon />} onClick={downloadCurrent} sx={toolbarBtn}>
            {t('Tải file')}
          </Button>
        </Tooltip>
        <Button startIcon={<FolderZipIcon />} onClick={downloadZip} disabled={project.files.length < 2} sx={toolbarBtn}>
          {t('Tải cả dự án (.zip)')}
        </Button>
        <Box sx={{ flex: 1 }} />
        <Tooltip title={t('Chữ nhỏ hơn')}>
          <IconButton
            onClick={() => update({ fontSize: Math.max(11, project.fontSize - 1) })}
            aria-label={t('Chữ nhỏ hơn')}
          >
            <TextDecreaseIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title={t('Chữ to hơn')}>
          <IconButton
            onClick={() => update({ fontSize: Math.min(24, project.fontSize + 1) })}
            aria-label={t('Chữ to hơn')}
          >
            <TextIncreaseIcon />
          </IconButton>
        </Tooltip>
      </Paper>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 3fr) minmax(0, 2fr)' } }}>
        {/* editor + tab file */}
        <Paper variant="outlined" sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              borderBottom: 1,
              borderColor: 'divider',
              bgcolor: 'action.hover',
            }}
          >
            <Tabs
              value={active.id}
              onChange={(_, v: string) => update({ active: v })}
              variant="scrollable"
              scrollButtons="auto"
              sx={{
                flex: 1,
                minHeight: 44,
                '& .MuiTab-root': { minHeight: 44, textTransform: 'none', py: 0, pr: 0.5 },
              }}
            >
              {project.files.map((f) => (
                <Tab
                  key={f.id}
                  value={f.id}
                  onDoubleClick={() => {
                    setRename(f)
                    setRenameValue(f.name)
                  }}
                  label={
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                      <Box component="span" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                        {f.name}
                      </Box>
                      {project.files.length > 1 && (
                        <Box
                          component="span"
                          role="button"
                          tabIndex={-1}
                          aria-label={t('Đóng {name}', { name: f.name })}
                          onClick={(e) => {
                            e.stopPropagation()
                            closeFile(f.id)
                          }}
                          sx={{
                            display: 'inline-flex',
                            borderRadius: 1,
                            p: 0.25,
                            '&:hover': { bgcolor: 'action.selected' },
                          }}
                        >
                          <CloseIcon sx={{ fontSize: 16 }} />
                        </Box>
                      )}
                    </Stack>
                  }
                />
              ))}
            </Tabs>
            <Tooltip title={t('Đổi tên file')}>
              <IconButton
                onClick={() => {
                  setRename(active)
                  setRenameValue(active.name)
                }}
                aria-label={t('Đổi tên file')}
              >
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
          {lang && isOnline(lang, project.cEngine) && (
            <Alert severity="info" icon="🌐" sx={{ borderRadius: 0, py: 0, fontSize: '0.875rem' }}>
              {t(
                '{lang} được biên dịch trên máy chủ cộng đồng wandbox.org: code và dữ liệu vào sẽ được gửi tới đó khi bấm Chạy. Có thể chậm hoặc bận lúc đông người.',
                { lang: infoOf(lang).label },
              )}
            </Alert>
          )}
          <Box sx={{ height: { xs: '55vh', lg: '64vh' }, minHeight: 320 }}>
            <CodeEditor
              docKey={active.id}
              value={active.content}
              lang={lang}
              onChange={setContent}
              onRun={run}
              fontSize={project.fontSize}
            />
          </Box>
          <Box
            sx={{
              px: 1.5,
              py: 0.5,
              borderTop: 1,
              borderColor: 'divider',
              color: 'text.secondary',
              fontSize: '0.8125rem',
              display: 'flex',
              gap: 2,
              flexWrap: 'wrap',
            }}
          >
            <span>{lang ? infoOf(lang).label : t('Văn bản thường')}</span>
            <span>{t('{n} dòng', { n: active.content.split('\n').length })}</span>
            {(lang === 'c' || lang === 'cpp') && (
              <ToggleButtonGroup
                size="small"
                exclusive
                value={project.cEngine}
                onChange={(_, v: CEngine | null) => v && update({ cEngine: v })}
                aria-label={t('Cách chạy C/C++')}
                sx={{ '& .MuiToggleButton-root': { py: 0, px: 1, textTransform: 'none', fontSize: '0.8125rem' } }}
              >
                <ToggleButton value="local">{t('Trên máy (cơ bản)')}</ToggleButton>
                <ToggleButton value="gcc">{t('GCC (online)')}</ToggleButton>
              </ToggleButtonGroup>
            )}
            {(lang === 'c' || lang === 'cpp') && project.cEngine === 'local' && (
              <span>
                {t(
                  'Hỗ trợ một phần thư viện chuẩn: iostream, cstdio, cmath, cstring, cctype, cstdlib, ctime, iomanip — chưa có string, vector.',
                )}
              </span>
            )}
            {lang === 'sql' && <span>{t('Mỗi lần chạy là một CSDL SQLite mới, trống.')}</span>}
            {lang === 'python' && <span>Pyodide {PYODIDE_VERSION}</span>}
          </Box>
        </Paper>

        {/* console + stdin */}
        <Paper
          variant="outlined"
          sx={{
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0,
            overflow: 'hidden',
            height: { lg: 'calc(64vh + 44px + 30px)' },
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              borderBottom: 1,
              borderColor: 'divider',
              bgcolor: 'action.hover',
            }}
          >
            <Tabs
              value={panel}
              onChange={(_, v: 'console' | 'stdin') => setPanel(v)}
              sx={{ flex: 1, minHeight: 44, '& .MuiTab-root': { minHeight: 44 } }}
            >
              <Tab value="console" label={t('Kết quả')} />
              <Tab value="stdin" label={project.stdin ? t('Dữ liệu vào ●') : t('Dữ liệu vào')} />
            </Tabs>
            {panel === 'console' && (
              <>
                <CopyButton text={output} label={t('Chép')} />
                <Tooltip title={t('Xoá kết quả')}>
                  <IconButton onClick={() => setLines([])} aria-label={t('Xoá kết quả')}>
                    <DeleteSweepIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </>
            )}
          </Box>
          {panel === 'console' ? (
            <Box
              ref={consoleRef}
              role="log"
              aria-live="polite"
              sx={{
                flex: 1,
                minHeight: { xs: 240, lg: 0 },
                maxHeight: { xs: 420, lg: 'none' },
                overflow: 'auto',
                bgcolor: '#1e2127',
                color: '#e6e6e6',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                fontSize: project.fontSize - 1,
                lineHeight: 1.55,
                p: 1.5,
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
              }}
            >
              {lines.length === 0 ? (
                <Box sx={{ color: '#8b93a1' }}>
                  {t('Bấm “Chạy” (Ctrl/⌘ + Enter) để chạy file đang mở. Kết quả hiện ở đây.')}
                </Box>
              ) : (
                lines.map((l, i) => (
                  <Box
                    key={i}
                    sx={{
                      color: l.kind === 'err' ? '#ff7b72' : l.kind === 'sys' ? '#7ee787' : 'inherit',
                      fontStyle: l.kind === 'sys' ? 'italic' : 'normal',
                      minHeight: '1.55em',
                    }}
                  >
                    {l.text}
                  </Box>
                ))
              )}
              {running && (
                <Box component="span" sx={{ color: '#8b93a1' }}>
                  ▌
                </Box>
              )}
            </Box>
          ) : (
            <Box sx={{ p: 1.5, flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography color="text.secondary" sx={{ fontSize: '0.9375rem' }}>
                {t(
                  'Nội dung này được đưa vào chương trình như bàn phím (stdin): input() trong Python/JS, cin / scanf trong C/C++, Scanner trong Java, gets trong Ruby, fgets(STDIN) trong PHP, io.read() trong Lua…',
                )}
              </Typography>
              <TextField
                multiline
                minRows={8}
                value={project.stdin}
                onChange={(e) => update({ stdin: e.target.value })}
                placeholder={'5\n3 8 1 9 4'}
                slotProps={{ htmlInput: { 'aria-label': t('Dữ liệu vào'), style: { fontFamily: 'monospace' } } }}
              />
            </Box>
          )}
        </Paper>
      </Box>

      {/* tạo file mới */}
      <Dialog open={newOpen} onClose={() => setNewOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{t('File mới')}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 0.5 }}>
            {(['local', 'online'] as const).map((where) => (
              <Box key={where}>
                <Typography variant="subtitle2" sx={{ mb: 0.75, color: 'text.secondary' }}>
                  {where === 'local' ? t('🔒 Chạy ngay trên máy') : t('🌐 Biên dịch online (wandbox.org)')}
                </Typography>
                <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr 1fr', sm: '1fr 1fr 1fr' } }}>
                  {LANGS.filter((l) => l.where === where).map((l) => (
                    <Button
                      key={l.id}
                      variant="outlined"
                      onClick={() => createFromLang(l.id)}
                      sx={{ justifyContent: 'space-between', textTransform: 'none', minHeight: 40 }}
                    >
                      <span>{l.label}</span>
                      <Box component="span" sx={{ fontFamily: 'monospace', opacity: 0.6, fontSize: '0.8125rem' }}>
                        .{l.ext}
                      </Box>
                    </Button>
                  ))}
                </Box>
              </Box>
            ))}
            <Divider>{t('hoặc')}</Divider>
            <Stack direction="row" spacing={1}>
              <TextField
                size="small"
                fullWidth
                label={t('Tên file (vd. utils.py)')}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                error={!!newName && !validName(newName)}
              />
              <Button
                variant="contained"
                disabled={!newName || !validName(newName)}
                onClick={() => {
                  addFile(newName, '')
                  setNewName('')
                  setNewOpen(false)
                }}
              >
                {t('Tạo')}
              </Button>
            </Stack>
          </Stack>
        </DialogContent>
      </Dialog>

      {/* đổi tên */}
      <Dialog open={!!rename} onClose={() => setRename(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('Đổi tên file')}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            sx={{ mt: 1 }}
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            error={!!renameError}
            helperText={renameError || t('Đuôi file quyết định ngôn ngữ, vd. .py, .js, .java, .go, .rs, .sql')}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRename(null)}>{t('Huỷ')}</Button>
          <Button
            variant="contained"
            disabled={!!renameError || !renameValue}
            onClick={() => {
              const target = rename
              setRename(null)
              if (target)
                setProject((p) => ({
                  ...p,
                  files: p.files.map((f) => (f.id === target.id ? { ...f, name: renameValue } : f)),
                }))
            }}
          >
            {t('Đổi tên')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* giới thiệu + nơi code được chạy — để cuối trang cho khung soạn code lên trên */}
      <Box>
        <Typography color="text.secondary">
          {t(
            'Viết, chạy và tải về code của {n} ngôn ngữ ngay trên trình duyệt: Python, JavaScript, TypeScript, C, C++, Java, Go, Rust, C#, PHP, Ruby, Lua, SQL… — có tô màu cú pháp, nhiều file, nhập dữ liệu vào và console.',
            { n: LANGS.length },
          )}
        </Typography>
        <Stack direction="row" spacing={0.75} sx={{ mt: 1, alignItems: 'center', color: 'text.secondary' }}>
          <PublicIcon sx={{ fontSize: 16 }} />
          <Typography variant="caption">
            {t(
              'Python, JavaScript, TypeScript, Lua, Ruby, PHP, SQL và C/C++ cơ bản chạy ngay trên máy bạn, trong một worker tách biệt. Python, Ruby, PHP tải trình chạy từ jsDelivr ở lần đầu. Java, Go, Rust, C#… và chế độ GCC được biên dịch trên wandbox.org — code và dữ liệu vào được gửi tới đó. Dự án được tự lưu trên máy này.',
            )}
          </Typography>
        </Stack>
      </Box>
    </Stack>
  )
}

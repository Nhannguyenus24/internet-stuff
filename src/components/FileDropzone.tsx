import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import { takeFiles } from '../lib/handoff.ts'
import { trackStart } from '../lib/analytics.ts'

interface Props {
  /** Giá trị cho thuộc tính accept của input, vd "application/pdf,.pdf" */
  accept: string
  title: string
  subtitle: string
  onFiles: (files: File[]) => void
  /** Mặc định true; false = chỉ nhận một file */
  multiple?: boolean
}

/** Vùng kéo-thả / bấm để chọn nhiều file, dùng chung cho các công cụ. */
export default function FileDropzone({ accept, title, subtitle, onFiles, multiple = true }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const { pathname } = useLocation()
  const onFilesRef = useRef(onFiles)
  useEffect(() => {
    onFilesRef.current = onFiles
  })

  // Nhận file do công cụ khác chuyển sang (xem lib/handoff.ts)
  useEffect(() => {
    const files = takeFiles(pathname, accept)
    if (files.length > 0) onFilesRef.current(multiple ? files : files.slice(0, 1))
  }, [pathname, accept, multiple])
  return (
    <Paper
      variant="outlined"
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          inputRef.current?.click()
        }
      }}
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        const files = [...e.dataTransfer.files]
        if (files.length === 0) return
        trackStart()
        onFiles(multiple ? files : files.slice(0, 1))
      }}
      sx={{
        p: { xs: 3, sm: 5 },
        textAlign: 'center',
        cursor: 'pointer',
        borderStyle: 'dashed',
        borderWidth: 2,
        borderColor: dragOver ? 'primary.main' : 'divider',
        bgcolor: dragOver ? 'action.hover' : 'background.paper',
        transition: 'border-color .15s, background-color .15s',
        '&:hover, &:focus-visible': { borderColor: 'primary.main', outline: 'none' },
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={(e) => {
          if (e.target.files) onFiles([...e.target.files])
          e.target.value = ''
        }}
      />
      <UploadFileIcon color="primary" sx={{ fontSize: 44, mb: 1 }} />
      <Typography variant="h6">{title}</Typography>
      <Typography variant="body2" color="text.secondary">
        {subtitle}
      </Typography>
    </Paper>
  )
}

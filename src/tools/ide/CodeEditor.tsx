import { useEffect, useRef } from 'react'
import { EditorView, basicSetup } from 'codemirror'
import { Compartment, EditorState, type Extension } from '@codemirror/state'
import { keymap } from '@codemirror/view'
import { indentWithTab } from '@codemirror/commands'
import { javascript } from '@codemirror/lang-javascript'
import { python } from '@codemirror/lang-python'
import { cpp } from '@codemirror/lang-cpp'
import { oneDark } from '@codemirror/theme-one-dark'
import Box from '@mui/material/Box'
import { useColorScheme } from '@mui/material/styles'
import type { Lang } from './langs.ts'

const langExt = (lang: Lang | null): Extension =>
  lang === 'js'
    ? javascript()
    : lang === 'ts'
      ? javascript({ typescript: true })
      : lang === 'python'
        ? python()
        : lang === 'c' || lang === 'cpp'
          ? cpp()
          : []

const lightTheme = EditorView.theme({
  '&': { backgroundColor: '#fffdf8' },
  '.cm-gutters': { backgroundColor: '#f3efe6', color: '#8a8173', border: 'none' },
  '.cm-activeLine': { backgroundColor: 'rgba(27, 95, 168, 0.06)' },
  '.cm-activeLineGutter': { backgroundColor: 'rgba(27, 95, 168, 0.1)' },
})

const sizeTheme = (px: number) => EditorView.theme({ '&': { fontSize: `${px}px` } })

interface Props {
  /** Khoá định danh tài liệu: đổi khoá = nạp nội dung mới (đổi tab), lịch sử hoàn tác riêng cho từng lần nạp */
  docKey: string
  value: string
  lang: Lang | null
  onChange: (value: string) => void
  /** Ctrl/Cmd + Enter */
  onRun?: () => void
  fontSize: number
}

/** Trình soạn code CodeMirror 6: tô màu cú pháp, số dòng, tự đóng ngoặc, gập code, tìm/thay (Ctrl+F)… */
export default function CodeEditor({ docKey, value, lang, onChange, onRun, fontSize }: Props) {
  const host = useRef<HTMLDivElement | null>(null)
  const view = useRef<EditorView | null>(null)
  const comps = useRef({ lang: new Compartment(), theme: new Compartment(), size: new Compartment() })
  const latest = useRef({ onChange, onRun, value, lang, fontSize, dark: false })
  const { mode, systemMode } = useColorScheme()
  const dark = (mode === 'system' ? systemMode : mode) === 'dark'

  useEffect(() => {
    latest.current = { onChange, onRun, value, lang, fontSize, dark }
  })

  const makeState = (doc: string) => {
    const l = latest.current
    return EditorState.create({
      doc,
      extensions: [
        basicSetup,
        keymap.of([
          indentWithTab,
          {
            key: 'Mod-Enter',
            run: () => {
              latest.current.onRun?.()
              return true
            },
          },
        ]),
        comps.current.lang.of(langExt(l.lang)),
        comps.current.theme.of(l.dark ? oneDark : lightTheme),
        comps.current.size.of(sizeTheme(l.fontSize)),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) latest.current.onChange(u.state.doc.toString())
        }),
        EditorView.theme({
          '&': { height: '100%' },
          '.cm-scroller': {
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
            lineHeight: 1.6,
          },
        }),
      ],
    })
  }

  // tạo editor một lần
  useEffect(() => {
    if (!host.current) return
    latest.current = { onChange, onRun, value, lang, fontSize, dark }
    const v = new EditorView({ parent: host.current, state: makeState(value) })
    view.current = v
    return () => v.destroy()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // đổi tab hoặc nạp file: thay toàn bộ tài liệu
  const firstKey = useRef(docKey)
  useEffect(() => {
    if (firstKey.current === docKey) return
    firstKey.current = docKey
    latest.current = { ...latest.current, value, lang, fontSize, dark }
    view.current?.setState(makeState(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docKey])

  useEffect(() => {
    view.current?.dispatch({ effects: comps.current.lang.reconfigure(langExt(lang)) })
  }, [lang])
  useEffect(() => {
    view.current?.dispatch({ effects: comps.current.theme.reconfigure(dark ? oneDark : lightTheme) })
  }, [dark])
  useEffect(() => {
    view.current?.dispatch({ effects: comps.current.size.reconfigure(sizeTheme(fontSize)) })
  }, [fontSize])

  return (
    <Box
      ref={host}
      sx={{
        height: '100%',
        minHeight: 0,
        '& .cm-editor': { height: '100%' },
        '& .cm-editor.cm-focused': { outline: 'none' },
      }}
    />
  )
}

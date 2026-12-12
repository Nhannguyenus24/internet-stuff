import type { CssRequest, CssResult, CssWarning } from './css.ts'

const ctx = self as unknown as Worker

interface Located {
  message: string
  line?: number
  column?: number
}

async function runSass(source: string, indented: boolean, compressed: boolean): Promise<CssResult> {
  const sass = await import('sass')
  const warnings: CssWarning[] = []
  try {
    const result = sass.compileString(source, {
      syntax: indented ? 'indented' : 'scss',
      style: compressed ? 'compressed' : 'expanded',
      logger: {
        warn: (message, options) => {
          if (warnings.length < 5) {
            warnings.push({ message: message.split('\n')[0], line: options.span ? options.span.start.line + 1 : undefined })
          }
        },
        debug: () => {},
      },
    })
    return { ok: true, output: result.css, warnings }
  } catch (e) {
    const err = e as { sassMessage?: string; message?: string; span?: { start?: { line: number; column: number } } }
    const start = err.span?.start
    return {
      ok: false,
      message: err.sassMessage ?? err.message ?? String(e),
      // Sass đếm dòng/cột từ 0
      line: start ? start.line + 1 : undefined,
      column: start ? start.column + 1 : undefined,
    }
  }
}

async function runLess(source: string, compressed: boolean): Promise<CssResult> {
  const [{ default: createLess }, { default: PluginLoader }] = await Promise.all([
    import('less/lib/less/index.js'),
    import('less/lib/less/environment/abstract-plugin-loader.js'),
  ])
  // Lõi LESS chạy không cần DOM; không có trình nạp file nên @import file ngoài sẽ báo lỗi rõ ràng.
  const less = createLess({}, [])
  less.PluginLoader = PluginLoader
  try {
    const result = await less.render(source, { compress: compressed })
    return { ok: true, output: result.css, warnings: [] }
  } catch (e) {
    const err = e as Partial<Located>
    return {
      ok: false,
      message: err.message ?? String(e),
      line: typeof err.line === 'number' ? err.line : undefined,
      // LESS đếm cột từ 0
      column: typeof err.column === 'number' ? err.column + 1 : undefined,
    }
  }
}

async function run(req: CssRequest): Promise<CssResult> {
  switch (req.mode) {
    case 'scss':
      return runSass(req.source, false, req.compressed)
    case 'sass':
      return runSass(req.source, true, req.compressed)
    case 'less':
      return runLess(req.source, req.compressed)
    case 'css-scss':
    case 'css-less': {
      // CSS hợp lệ cũng là SCSS/LESS hợp lệ: chỉ cần chạy thử qua trình biên dịch để chắc nó đọc được,
      // rồi trả lại đúng nội dung gốc (không tự lồng selector để khỏi đổi thứ tự luật).
      const check = req.mode === 'css-scss' ? await runSass(req.source, false, false) : await runLess(req.source, false)
      return check.ok ? { ok: true, output: req.source, warnings: check.warnings } : check
    }
  }
}

ctx.onmessage = async (ev: MessageEvent<CssRequest & { id: number }>) => {
  let result: CssResult
  try {
    result = await run(ev.data)
  } catch (e) {
    result = { ok: false, code: 'load-failed', message: e instanceof Error ? e.message : String(e) }
  }
  ctx.postMessage({ id: ev.data.id, result })
}

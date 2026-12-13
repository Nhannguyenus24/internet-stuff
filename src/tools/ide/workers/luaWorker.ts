/// <reference lib="webworker" />
// Lua 5.4 thật (biên dịch sang WebAssembly bởi wasmoon) — chạy hoàn toàn trên máy.
import { LuaFactory } from 'wasmoon'
import glueUrl from 'wasmoon/dist/glue.wasm?url'
import { done, err, streamer, type RunRequest } from './protocol.ts'

const PRELUDE = `
local __w, __r = __ide_write, __ide_read
__ide_write, __ide_read = nil, nil
print = function(...)
  local n, t = select('#', ...), {}
  for i = 1, n do t[i] = tostring((select(i, ...))) end
  __w(table.concat(t, '\\t') .. '\\n')
end
local function write(...)
  for i = 1, select('#', ...) do __w(tostring((select(i, ...)))) end
end
io.write = function(...) write(...) return io.stdout end
local function read(...)
  local fmts, res = { ... }, {}
  if #fmts == 0 then fmts = { 'l' } end
  for i, f in ipairs(fmts) do
    res[i] = __r(tostring(f))
    if res[i] == nil then break end
  end
  return table.unpack(res, 1, #fmts)
end
io.read = read
io.lines = function() return function() return __r('l') end end
io.stdout = setmetatable({}, { __index = { write = function(self, ...) write(...) return self end, flush = function() end, close = function() end } })
io.stdin = setmetatable({}, { __index = { read = function(self, ...) return read(...) end, lines = function() return io.lines() end } })
`

self.onmessage = async (e: MessageEvent<RunRequest>) => {
  const { code, main, files, stdin } = e.data
  const stdout = streamer('out')
  let pos = 0
  // io.read: "l"/"L" dòng, "n" số, "a" phần còn lại, số k = k ký tự
  const read = (fmt: string) => {
    const f = fmt.replace(/^\*/, '')
    if (pos >= stdin.length && f !== 'a') return null
    if (f.startsWith('n')) {
      const m = /^\s*([+-]?(?:0x[\da-f]+|\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?))/i.exec(stdin.slice(pos))
      if (!m) return null
      pos += m[0].length
      return Number(m[1])
    }
    if (f.startsWith('a')) {
      const rest = stdin.slice(pos)
      pos = stdin.length
      return rest
    }
    if (/^\d+$/.test(f)) {
      const s = stdin.slice(pos, pos + Number(f))
      pos += s.length
      return s
    }
    const nl = stdin.indexOf('\n', pos)
    const end = nl < 0 ? stdin.length : nl
    const line = stdin.slice(pos, end).replace(/\r$/, '')
    pos = nl < 0 ? stdin.length : nl + 1
    return f.startsWith('L') && nl >= 0 ? line + '\n' : line
  }
  let exit = 0
  try {
    const factory = new LuaFactory(glueUrl)
    for (const f of files) if (f.name.endsWith('.lua')) await factory.mountFile(f.name, f.content)
    const lua = await factory.createEngine({ injectObjects: false })
    try {
      lua.global.set('__ide_write', (s: string) => stdout.write(s))
      lua.global.set('__ide_read', read)
      await lua.doString(PRELUDE)
      // nạp qua load() với tên chunk "@main.lua" để lỗi báo dạng "main.lua:9: …"
      lua.global.set('__ide_code', code.replace(/^#!.*/, ''))
      await lua.doString(
        `local c = __ide_code; __ide_code = nil; local f, e = load(c, ${JSON.stringify('@' + main)}); if not f then error(e, 0) end; return f()`,
      )
    } finally {
      lua.global.close()
    }
  } catch (ex) {
    stdout.flush()
    // bỏ các khung của đoạn mã nạp (dòng [string "local c = …"]) khỏi traceback
    const msg = (ex instanceof Error ? ex.message : String(ex))
      .split('\n')
      .filter((l) => !/\[string "|\[C\]: in (function 'error'|\?)/.test(l))
      .join('\n')
    err(msg)
    exit = 1
  }
  stdout.flush()
  done(exit)
}

import { useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import DownloadIcon from '@mui/icons-material/Download'
import CodeField from '../../components/CodeField.tsx'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { downloadText } from '../../lib/download.ts'
import { t } from '../../i18n/index.ts'
import { Code } from '../network/common.tsx'
import { AI_CRAWLERS, COMMON_AGENTS, buildRobots, check, parseRobots, type BuilderGroup } from './lib/robots.ts'
import { CheckLine } from './ui.tsx'

const lines = (s: string) => s.split('\n')

interface UiGroup {
  id: number
  agents: string[]
  disallow: string
  allow: string
  crawlDelay: string
}

let nextId = 1
const group = (agents: string[], disallow = '', allow = '', crawlDelay = ''): UiGroup => ({ id: nextId++, agents, disallow, allow, crawlDelay })

const PRESETS: { id: string; label: string; groups: () => UiGroup[]; ai: boolean }[] = [
  { id: 'allow', label: t('Cho phép tất cả'), groups: () => [group(['*'])], ai: false },
  { id: 'block', label: t('Chặn tất cả'), groups: () => [group(['*'], '/')], ai: false },
  {
    id: 'wp',
    label: 'WordPress',
    groups: () => [group(['*'], '/wp-admin/\n/?s=\n/search/', '/wp-admin/admin-ajax.php')],
    ai: false,
  },
  { id: 'ai', label: t('Chặn bot AI, cho phép tìm kiếm'), groups: () => [group(['*'])], ai: true },
]

const SAMPLE_TEST = `User-agent: *
Disallow: /admin/
Allow: /admin/public/
Disallow: /*.pdf$
Disallow: /search

User-agent: GPTBot
Disallow: /

Sitemap: https://example.com/sitemap.xml
`

function Generator({ onTest }: { onTest: (text: string) => void }) {
  const [groups, setGroups] = useState<UiGroup[]>(() => [group(['*'], '/admin/\n/tmp/')])
  const [blockAi, setBlockAi] = useState<string[]>([])
  const [sitemaps, setSitemaps] = useState('https://example.com/sitemap.xml')

  const update = (id: number, patch: Partial<UiGroup>) => setGroups((gs) => gs.map((g) => (g.id === id ? { ...g, ...patch } : g)))

  const output = useMemo(() => {
    const built: BuilderGroup[] = groups.map((g) => ({ agents: g.agents, allow: lines(g.allow), disallow: lines(g.disallow), crawlDelay: g.crawlDelay }))
    if (blockAi.length) built.push({ agents: blockAi, allow: [], disallow: ['/'], crawlDelay: '' })
    return buildRobots(built, lines(sitemaps))
  }, [groups, blockAi, sitemaps])

  const applyPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id)
    if (!p) return
    setGroups(p.groups())
    setBlockAi(p.ai ? AI_CRAWLERS.map((a) => a.ua) : [])
  }

  const toggleAi = (ua: string) => setBlockAi((cur) => (cur.includes(ua) ? cur.filter((x) => x !== ua) : [...cur, ua]))

  return (
    <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }, alignItems: 'start' }}>
      <Stack spacing={3} sx={{ minWidth: 0 }}>
        <Section title={t('Mẫu có sẵn')}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {PRESETS.map((p) => (
              <Button key={p.id} variant="outlined" size="small" onClick={() => applyPreset(p.id)}>
                {p.label}
              </Button>
            ))}
          </Stack>
        </Section>

        <Section
          title={t('Luật theo user-agent')}
          action={
            <Button startIcon={<AddIcon />} onClick={() => setGroups((gs) => [...gs, group(['Googlebot'])])}>
              {t('Thêm nhóm')}
            </Button>
          }
        >
          <Stack spacing={2}>
            {groups.map((g) => (
              <Paper key={g.id} variant="outlined" sx={{ p: 2 }}>
                <Stack spacing={1.5}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
                    <Autocomplete
                      multiple
                      freeSolo
                      options={COMMON_AGENTS}
                      value={g.agents}
                      onChange={(_, v) => update(g.id, { agents: v })}
                      sx={{ flexGrow: 1, minWidth: 0 }}
                      renderInput={(params) => (
                        <TextField {...params} size="small" label="User-agent" placeholder={t('Gõ tên bot rồi Enter, * = mọi bot')} />
                      )}
                    />
                    <Tooltip title={t('Xoá nhóm')}>
                      <span>
                        <IconButton onClick={() => setGroups((gs) => gs.filter((x) => x.id !== g.id))} disabled={groups.length === 1} aria-label={t('Xoá nhóm')}>
                          <DeleteIcon />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Stack>
                  <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                    <TextField
                      multiline
                      minRows={3}
                      size="small"
                      label={t('Disallow (mỗi dòng một đường dẫn)')}
                      placeholder={'/admin/\n/*?sort='}
                      value={g.disallow}
                      onChange={(e) => update(g.id, { disallow: e.target.value })}
                      slotProps={{ htmlInput: { spellCheck: false }, inputLabel: { shrink: true } }}
                    />
                    <TextField
                      multiline
                      minRows={3}
                      size="small"
                      label={t('Allow (ngoại lệ trong vùng bị chặn)')}
                      placeholder="/admin/public/"
                      value={g.allow}
                      onChange={(e) => update(g.id, { allow: e.target.value })}
                      slotProps={{ htmlInput: { spellCheck: false }, inputLabel: { shrink: true } }}
                    />
                  </Box>
                  <TextField
                    size="small"
                    label={t('Crawl-delay (giây, tuỳ chọn — Google bỏ qua)')}
                    value={g.crawlDelay}
                    onChange={(e) => update(g.id, { crawlDelay: e.target.value.replace(/[^\d.]/g, '') })}
                    sx={{ maxWidth: 320 }}
                    slotProps={{ htmlInput: { inputMode: 'decimal' }, inputLabel: { shrink: true } }}
                  />
                </Stack>
              </Paper>
            ))}
          </Stack>
        </Section>

        <Section
          title={t('Chặn bot AI ({count}/{total})', { count: blockAi.length, total: AI_CRAWLERS.length })}
          action={
            <Stack direction="row" spacing={1}>
              <Button size="small" onClick={() => setBlockAi(AI_CRAWLERS.map((a) => a.ua))}>
                {t('Chọn tất cả')}
              </Button>
              <Button size="small" onClick={() => setBlockAi([])} disabled={!blockAi.length}>
                {t('Bỏ chọn')}
              </Button>
            </Stack>
          }
        >
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            {t('Các bot này thu thập nội dung để huấn luyện hoặc trả lời bằng AI. Chặn chúng không ảnh hưởng thứ hạng trên Google/Bing (Google-Extended chỉ là cờ cho Gemini, không phải Googlebot).')}
          </Typography>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {AI_CRAWLERS.map((a) => {
              const on = blockAi.includes(a.ua)
              return (
                <Chip
                  key={a.ua}
                  label={`${a.ua} · ${a.owner}`}
                  clickable
                  onClick={() => toggleAi(a.ua)}
                  color={on ? 'error' : 'default'}
                  variant={on ? 'filled' : 'outlined'}
                  aria-pressed={on}
                />
              )
            })}
          </Stack>
        </Section>

        <Section title="Sitemap">
          <TextField
            fullWidth
            multiline
            minRows={2}
            size="small"
            label={t('URL sitemap (mỗi dòng một URL đầy đủ)')}
            value={sitemaps}
            onChange={(e) => setSitemaps(e.target.value)}
            slotProps={{ htmlInput: { spellCheck: false }, inputLabel: { shrink: true } }}
          />
        </Section>
      </Stack>

      <Box sx={{ position: { lg: 'sticky' }, top: { lg: 80 }, minWidth: 0 }}>
        <Section>
          <CodeField
            label="robots.txt"
            value={output}
            minRows={12}
            maxRows={30}
            noWrap
            actions={
              <>
                <Button size="small" onClick={() => onTest(output)}>
                  {t('Kiểm tra')}
                </Button>
                <Button size="small" startIcon={<DownloadIcon />} onClick={() => downloadText(output, 'robots.txt')}>
                  {t('Tải về')}
                </Button>
              </>
            }
          />
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            {t('Đặt tệp ở gốc tên miền: https://ten-mien/robots.txt. robots.txt chỉ là lời đề nghị — bot xấu có thể phớt lờ; không dùng để giấu trang bí mật.')}
          </Typography>
        </Section>
      </Box>
    </Box>
  )
}

function Tester({ text, setText }: { text: string; setText: (s: string) => void }) {
  const [url, setUrl] = useState('https://example.com/admin/public/logo.png')
  const [ua, setUa] = useState('Googlebot')
  const parsed = useMemo(() => parseRobots(text), [text])
  const verdict = text.trim() && url.trim() && ua.trim() ? check(parsed, ua, url) : null

  return (
    <Stack spacing={3}>
      <Section>
        <Stack spacing={2}>
          <CodeField
            label="robots.txt"
            value={text}
            onChange={setText}
            minRows={8}
            maxRows={20}
            noWrap
            placeholder={'User-agent: *\nDisallow: /admin/'}
            actions={
              <Button size="small" onClick={() => setText(SAMPLE_TEST)}>
                {t('Dán mẫu')}
              </Button>
            }
          />
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr' } }}>
            <TextField
              label={t('URL hoặc đường dẫn cần kiểm tra')}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              slotProps={{ htmlInput: { spellCheck: false, autoCapitalize: 'none' }, inputLabel: { shrink: true } }}
            />
            <Autocomplete
              freeSolo
              options={COMMON_AGENTS}
              value={ua}
              onInputChange={(_, v) => setUa(v)}
              renderInput={(params) => <TextField {...params} label="User-agent" slotProps={{ inputLabel: { shrink: true } }} />}
            />
          </Box>
        </Stack>
      </Section>

      {verdict && (
        <Alert severity={verdict.allowed ? 'success' : 'error'} variant="filled" sx={{ fontSize: '1.05rem' }}>
          <Typography sx={{ fontWeight: 700, fontSize: '1.15rem' }}>{verdict.allowed ? t('ĐƯỢC PHÉP thu thập') : t('BỊ CHẶN')}</Typography>
          {verdict.rule ? (
            <>
              {t('Luật quyết định (dòng {line}):', { line: verdict.rule.line })}{' '}
              <Code>{`${verdict.rule.type === 'allow' ? 'Allow' : 'Disallow'}: ${verdict.rule.path}`}</Code>
            </>
          ) : verdict.groups.length === 0 ? (
            t('Không có nhóm nào áp dụng cho bot này (không có nhóm * ) — mặc định được phép.')
          ) : (
            t('Không luật nào khớp đường dẫn — mặc định được phép.')
          )}
        </Alert>
      )}

      {verdict && (
        <Section title={t('Giải thích')}>
          <Stack spacing={1.25}>
            <CheckLine level="info" title={verdict.matchedAgent ? t('Nhóm áp dụng: User-agent: {agent}', { agent: verdict.matchedAgent === '*' ? '*' : verdict.groups.flatMap((g) => g.agents).join(', ') }) : t('Không có nhóm áp dụng')}>
              {verdict.matchedAgent === '*' ? t('Không có nhóm riêng cho bot này nên dùng nhóm *. Các nhóm khác bị bỏ qua hoàn toàn.') : verdict.matchedAgent ? t('Bot chỉ theo nhóm cụ thể nhất khớp tên nó; nhóm * bị bỏ qua.') : null}
            </CheckLine>
            {verdict.matches.length > 1 && (
              <CheckLine level="info" title={t('{count} luật cùng khớp — luật có đường dẫn dài nhất thắng; dài bằng nhau thì Allow thắng.', { count: verdict.matches.length })}>
                <Stack spacing={0.25} sx={{ mt: 0.5 }}>
                  {verdict.matches.map((m) => (
                    <Code key={m.line}>{`${m.line}: ${m.type === 'allow' ? 'Allow' : 'Disallow'}: ${m.path}${m === verdict.rule ? '  ←' : ''}`}</Code>
                  ))}
                </Stack>
              </CheckLine>
            )}
          </Stack>
        </Section>
      )}

      {text.trim() && (
        <Section title={t('Tóm tắt tệp')}>
          <Stack spacing={1.25}>
            <CheckLine level="info" title={t('{groups} nhóm user-agent · {rules} luật · {maps} sitemap', { groups: parsed.groups.length, rules: parsed.groups.reduce((n, g) => n + g.rules.length, 0), maps: parsed.sitemaps.length })} />
            {parsed.warnings.map((w) => (
              <CheckLine
                key={w.line}
                level="warn"
                title={
                  w.kind === 'orphan'
                    ? t('Dòng {line}: luật nằm trước mọi User-agent — bị bỏ qua.', { line: w.line })
                    : w.kind === 'syntax'
                      ? t('Dòng {line}: sai cú pháp (thiếu dấu ":").', { line: w.line })
                      : t('Dòng {line}: chỉ thị không chuẩn — Google bỏ qua.', { line: w.line })
                }
              >
                <Code>{w.text}</Code>
              </CheckLine>
            ))}
            {parsed.groups.some((g) => g.agents.some((a) => a === '*') && g.rules.some((r) => r.type === 'disallow' && r.path === '/')) && (
              <CheckLine level="warn" title={t('Nhóm * chặn toàn bộ trang (Disallow: /) — Google và Bing sẽ không thu thập trang nào.')} />
            )}
            {parsed.sitemaps.some((s) => !/^https?:\/\//i.test(s)) && <CheckLine level="warn" title={t('Sitemap phải là URL đầy đủ, bắt đầu bằng https://.')} />}
            {new Blob([text]).size > 500 * 1024 && <CheckLine level="fail" title={t('Tệp lớn hơn 500 KiB — Google bỏ qua phần vượt quá.')} />}
          </Stack>
        </Section>
      )}
    </Stack>
  )
}

export default function RobotsTxtPage() {
  const [tab, setTab] = useState<'build' | 'test'>('build')
  const [testText, setTestText] = useState('')

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Tạo & kiểm tra robots.txt')}
        description={t('Tạo robots.txt theo từng bot (có sẵn danh sách bot AI để chặn), rồi kiểm tra một URL có bị chặn không theo đúng cách Googlebot đọc.')}
      />
      <ToggleButtonGroup exclusive size="small" value={tab} onChange={(_, v) => v && setTab(v)}>
        <ToggleButton value="build">{t('Tạo robots.txt')}</ToggleButton>
        <ToggleButton value="test">{t('Kiểm tra URL')}</ToggleButton>
      </ToggleButtonGroup>
      {/* Giữ cả hai phần trong cây để chuyển qua lại không mất dữ liệu đang nhập */}
      <Box sx={{ display: tab === 'build' ? 'block' : 'none' }}>
        <Generator
          onTest={(text) => {
            setTestText(text)
            setTab('test')
          }}
        />
      </Box>
      <Box sx={{ display: tab === 'test' ? 'block' : 'none' }}>
        <Tester text={testText} setText={setTestText} />
      </Box>
    </Stack>
  )
}

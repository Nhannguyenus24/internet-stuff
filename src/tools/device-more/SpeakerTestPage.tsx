import { useCallback, useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import MenuItem from '@mui/material/MenuItem'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'
import StopIcon from '@mui/icons-material/Stop'
import VolumeUpIcon from '@mui/icons-material/VolumeUp'
import Section from '../../components/Section.tsx'
import ToolHeader from '../../components/ToolHeader.tsx'
import { t } from '../../i18n/index.ts'
import { MONO } from '../../theme.ts'

type Channel = 'left' | 'both' | 'right'
type Wave = OscillatorType

const F_MIN = 20
const F_MAX = 20000
/** Vị trí thanh trượt 0…1000 ↔ tần số theo thang log */
const toFreq = (x: number) => Math.round(F_MIN * Math.pow(F_MAX / F_MIN, x / 1000))
const toPos = (f: number) => (Math.log(f / F_MIN) / Math.log(F_MAX / F_MIN)) * 1000

const formatHz = (f: number) => (f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 1 : 2)} kHz` : `${Math.round(f)} Hz`)

/** Nhiễu hồng (thuật toán Paul Kellet), mono, lặp được. */
function pinkNoise(ctx: AudioContext, seconds = 4): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + w * 0.0555179
    b1 = 0.99332 * b1 + w * 0.0750759
    b2 = 0.969 * b2 + w * 0.153852
    b3 = 0.8665 * b3 + w * 0.3104856
    b4 = 0.55 * b4 + w * 0.5329522
    b5 = -0.7616 * b5 - w * 0.016898
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
    b6 = w * 0.115926
  }
  return buf
}

function PlayStop({ active, onPlay, onStop, label }: { active: boolean; onPlay: () => void; onStop: () => void; label: string }) {
  return (
    <Button variant={active ? 'contained' : 'outlined'} startIcon={active ? <StopIcon /> : <PlayArrowIcon />} onClick={() => (active ? onStop() : onPlay())}>
      {label}
    </Button>
  )
}

interface Playing {
  id: string
  stop: () => void
}

type SinkCtx = AudioContext & { setSinkId?: (id: string) => Promise<void> }

export default function SpeakerTestPage() {
  const ctxRef = useRef<AudioContext | null>(null)
  const masterRef = useRef<GainNode | null>(null)
  const noiseRef = useRef<AudioBuffer | null>(null)
  const playingRef = useRef<Playing | null>(null)
  const toneRef = useRef<OscillatorNode | null>(null)
  const sweepRef = useRef<{ t0: number; dur: number } | null>(null)
  const freqLabelRef = useRef<HTMLSpanElement>(null)

  const [playing, setPlaying] = useState<string | null>(null)
  const [volume, setVolume] = useState(30)
  const [freq, setFreq] = useState(1000)
  const [wave, setWave] = useState<Wave>('sine')
  const [toneChannel, setToneChannel] = useState<Channel>('both')
  const [sweepSeconds, setSweepSeconds] = useState(15)
  const [heardUpTo, setHeardUpTo] = useState<number | null>(null)
  const [outputs, setOutputs] = useState<MediaDeviceInfo[]>([])
  const [sinkId, setSinkId] = useState('')
  const [error, setError] = useState('')

  const sinkSupported = typeof AudioContext !== 'undefined' && 'setSinkId' in AudioContext.prototype

  const engine = useCallback(() => {
    if (!ctxRef.current) {
      const ctx = new AudioContext()
      const master = ctx.createGain()
      master.gain.value = (volume / 100) ** 2
      master.connect(ctx.destination)
      ctxRef.current = ctx
      masterRef.current = master
    }
    const ctx = ctxRef.current
    if (ctx.state === 'suspended') void ctx.resume()
    return { ctx, master: masterRef.current! }
  }, [volume])

  const stop = useCallback(() => {
    playingRef.current?.stop()
    playingRef.current = null
    toneRef.current = null
    sweepRef.current = null
    setPlaying(null)
  }, [])

  /** Nối nguồn mono vào kênh trái/phải qua bộ trộn; `invertRight` đảo pha kênh phải. */
  const route = useCallback(
    (src: AudioNode, channel: Channel, invertRight = false) => {
      const { ctx, master } = engine()
      const env = ctx.createGain()
      env.gain.setValueAtTime(0, ctx.currentTime)
      env.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.02)
      const l = ctx.createGain()
      const r = ctx.createGain()
      l.gain.value = channel === 'right' ? 0 : 1
      r.gain.value = channel === 'left' ? 0 : invertRight ? -1 : 1
      const merger = ctx.createChannelMerger(2)
      src.connect(env)
      env.connect(l).connect(merger, 0, 0)
      env.connect(r).connect(merger, 0, 1)
      merger.connect(master)
      return {
        fadeOut: (after: () => void) => {
          const now = ctx.currentTime
          env.gain.cancelScheduledValues(now)
          env.gain.setValueAtTime(env.gain.value, now)
          env.gain.linearRampToValueAtTime(0, now + 0.03)
          window.setTimeout(() => {
            after()
            merger.disconnect()
          }, 60)
        },
      }
    },
    [engine],
  )

  const start = useCallback(
    (id: string, build: () => Playing['stop']) => {
      setError('')
      try {
        playingRef.current?.stop()
        const stopFn = build()
        playingRef.current = { id, stop: stopFn }
        setPlaying(id)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    },
    [],
  )

  /** Ba nốt ngắn (Đô–Mi–Sol) ở một kênh — dễ nhận ra bên nào đang kêu. */
  const playChannel = (channel: Channel) =>
    start(`ch-${channel}`, () => {
      const { ctx } = engine()
      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      const g = ctx.createGain()
      const t0 = ctx.currentTime + 0.03
      const notes = [523.25, 659.25, 783.99]
      g.gain.setValueAtTime(0, t0)
      for (let rep = 0; rep < 2; rep++) {
        notes.forEach((f, i) => {
          const at = t0 + rep * 1.1 + i * 0.25
          osc.frequency.setValueAtTime(f, at)
          g.gain.setValueAtTime(0, at)
          g.gain.linearRampToValueAtTime(0.9, at + 0.02)
          g.gain.exponentialRampToValueAtTime(0.01, at + 0.23)
        })
      }
      osc.connect(g)
      const out = route(g, channel)
      osc.start(t0)
      const end = t0 + 2.2
      osc.stop(end)
      osc.onended = () => {
        if (playingRef.current?.id === `ch-${channel}`) {
          playingRef.current = null
          setPlaying(null)
        }
      }
      return () => out.fadeOut(() => osc.stop())
    })

  const playTone = () =>
    start('tone', () => {
      const { ctx } = engine()
      const osc = ctx.createOscillator()
      osc.type = wave
      osc.frequency.value = freq
      const g = ctx.createGain()
      // sóng vuông/răng cưa to hơn sin nhiều ở cùng biên độ
      g.gain.value = wave === 'sine' ? 0.8 : wave === 'triangle' ? 0.7 : 0.3
      osc.connect(g)
      const out = route(g, toneChannel)
      osc.start()
      toneRef.current = osc
      return () => out.fadeOut(() => osc.stop())
    })

  const playSweep = () => {
    setHeardUpTo(null)
    start('sweep', () => {
      const { ctx } = engine()
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      const t0 = ctx.currentTime + 0.05
      osc.frequency.setValueAtTime(F_MIN, t0)
      osc.frequency.exponentialRampToValueAtTime(F_MAX, t0 + sweepSeconds)
      const g = ctx.createGain()
      g.gain.value = 0.8
      osc.connect(g)
      const out = route(g, 'both')
      osc.start(t0)
      osc.stop(t0 + sweepSeconds)
      sweepRef.current = { t0, dur: sweepSeconds }
      osc.onended = () => {
        if (playingRef.current?.id === 'sweep') {
          playingRef.current = null
          sweepRef.current = null
          setPlaying(null)
        }
      }
      return () => out.fadeOut(() => osc.stop())
    })
  }

  const currentSweepFreq = () => {
    const s = sweepRef.current
    const ctx = ctxRef.current
    if (!s || !ctx) return null
    const p = Math.min(1, Math.max(0, (ctx.currentTime - s.t0) / s.dur))
    return F_MIN * Math.pow(F_MAX / F_MIN, p)
  }

  const playNoise = (id: string, channel: Channel, invert = false) =>
    start(id, () => {
      const { ctx } = engine()
      noiseRef.current ??= pinkNoise(ctx)
      const src = ctx.createBufferSource()
      src.buffer = noiseRef.current
      src.loop = true
      const out = route(src, channel, invert)
      src.start()
      return () => out.fadeOut(() => src.stop())
    })

  // Hiện tần số đang quét
  useEffect(() => {
    if (playing !== 'sweep') return
    let raf = 0
    const tick = () => {
      const f = currentSweepFreq()
      if (f !== null && freqLabelRef.current) freqLabelRef.current.textContent = formatHz(f)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing])

  // Đổi tần số / dạng sóng khi đang phát
  useEffect(() => {
    const osc = toneRef.current
    const ctx = ctxRef.current
    if (!osc || !ctx) return
    osc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.015)
    osc.type = wave
  }, [freq, wave])

  useEffect(() => {
    const m = masterRef.current
    const ctx = ctxRef.current
    if (m && ctx) m.gain.setTargetAtTime((volume / 100) ** 2, ctx.currentTime, 0.02)
  }, [volume])

  const loadOutputs = useCallback(() => {
    navigator.mediaDevices
      ?.enumerateDevices()
      .then((list) => setOutputs(list.filter((d) => d.kind === 'audiooutput' && d.deviceId)))
      .catch(() => {})
  }, [])

  useEffect(() => {
    loadOutputs()
    const md = navigator.mediaDevices
    md?.addEventListener('devicechange', loadOutputs)
    return () => {
      md?.removeEventListener('devicechange', loadOutputs)
      playingRef.current?.stop()
      void ctxRef.current?.close()
    }
  }, [loadOutputs])

  /** Một số trình duyệt chỉ cho xem tên loa sau khi đã cấp quyền micro. */
  const revealNames = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true })
      s.getTracks().forEach((tr) => tr.stop())
      loadOutputs()
    } catch {
      setError(t('Không có quyền micro nên trình duyệt không cho xem tên thiết bị.'))
    }
  }

  const chooseSink = async (id: string) => {
    setSinkId(id)
    try {
      const { ctx } = engine()
      await (ctx as SinkCtx).setSinkId?.(id === 'default' ? '' : id)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <Stack spacing={3}>
      <ToolHeader
        title={t('Kiểm tra loa trái phải')}
        description={t('Kiểm tra loa/tai nghe: kênh trái, phải, quét tần số 20 Hz–20 kHz, máy phát âm, nhiễu hồng và kiểm tra đấu ngược pha.')}
      />

      <Alert severity="warning">{t('Bắt đầu với âm lượng nhỏ. Âm tần số cao và quét tần số có thể gây khó chịu hoặc hại loa tweeter nếu mở quá to.')}</Alert>
      {error && <Alert severity="error">{error}</Alert>}

      <Section title={t('Âm lượng & thiết bị phát')}>
        <Stack spacing={2}>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <VolumeUpIcon color="action" />
            <Slider value={volume} onChange={(_, v) => setVolume(v as number)} min={0} max={100} valueLabelDisplay="auto" aria-label={t('Âm lượng')} />
            <Typography sx={{ minWidth: 48, fontVariantNumeric: 'tabular-nums' }}>{volume}%</Typography>
          </Stack>
          {sinkSupported ? (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
              <TextField select size="small" label={t('Phát ra')} value={sinkId || 'default'} onChange={(e) => void chooseSink(e.target.value)} sx={{ minWidth: 260 }}>
                <MenuItem value="default">{t('Mặc định của hệ thống')}</MenuItem>
                {outputs
                  .filter((d) => d.deviceId !== 'default')
                  .map((d, i) => (
                    <MenuItem key={d.deviceId} value={d.deviceId}>
                      {d.label || t('Loa {n}', { n: i + 1 })}
                    </MenuItem>
                  ))}
              </TextField>
              {outputs.some((d) => !d.label) && (
                <Button size="small" onClick={() => void revealNames()}>
                  {t('Hiện tên thiết bị')}
                </Button>
              )}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              {t('Trình duyệt này không cho chọn thiết bị phát — âm thanh ra thiết bị mặc định của hệ thống.')}
            </Typography>
          )}
        </Stack>
      </Section>

      <Section title={t('Loa trái / phải')}>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          {(['left', 'both', 'right'] as Channel[]).map((ch) => {
            const id = `ch-${ch}`
            const label = ch === 'left' ? t('Trái') : ch === 'right' ? t('Phải') : t('Cả hai')
            return (
              <Button
                key={ch}
                variant={playing === id ? 'contained' : 'outlined'}
                onClick={() => (playing === id ? stop() : playChannel(ch))}
                sx={{ minHeight: 88, flexDirection: 'column', fontSize: '1.1rem' }}
              >
                <span aria-hidden>{ch === 'left' ? '◀' : ch === 'right' ? '▶' : '◀ ▶'}</span>
                {label}
              </Button>
            )
          })}
        </Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
          {t('Bấm "Trái" mà nghe bên phải là dây/loa bị đấu ngược. Với tai nghe, kiểm tra chữ L/R trên tai nghe.')}
        </Typography>
      </Section>

      <Section title={t('Quét tần số 20 Hz – 20 kHz')}>
        <Stack spacing={2}>
          <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <PlayStop active={playing === 'sweep'} onPlay={playSweep} onStop={stop} label={t('Quét')} />
            <TextField select size="small" label={t('Thời lượng')} value={sweepSeconds} onChange={(e) => setSweepSeconds(Number(e.target.value))} sx={{ width: 140 }}>
              {[8, 15, 30, 60].map((s) => (
                <MenuItem key={s} value={s}>
                  {t('{count} giây', { count: s })}
                </MenuItem>
              ))}
            </TextField>
            <Button
              disabled={playing !== 'sweep'}
              onClick={() => {
                const f = currentSweepFreq()
                if (f !== null) setHeardUpTo(f)
                stop()
              }}
            >
              {t('Không còn nghe thấy')}
            </Button>
          </Stack>
          <Typography sx={{ fontFamily: MONO, fontSize: '2rem', fontWeight: 700 }}>
            <span ref={freqLabelRef}>{playing === 'sweep' ? '' : '—'}</span>
          </Typography>
          {heardUpTo !== null && (
            <Alert severity="info">
              {t('Bạn nghe được tới khoảng {f}. Tai người trẻ thường nghe tới 16–20 kHz; ngưỡng giảm dần theo tuổi. Loa nhỏ/laptop thường không phát được dưới 80–100 Hz.', { f: formatHz(heardUpTo) })}
            </Alert>
          )}
          <Typography variant="caption" color="text.secondary">
            {t('Nghe kỹ tiếng rè, lạch xạch ở các dải tần — đó là dấu hiệu màng loa rách hoặc vật lạ trong loa.')}
          </Typography>
        </Stack>
      </Section>

      <Section title={t('Máy phát âm')}>
        <Stack spacing={2}>
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <Typography sx={{ fontFamily: MONO, fontWeight: 700, minWidth: 96 }}>{formatHz(freq)}</Typography>
            <Slider value={toPos(freq)} min={0} max={1000} onChange={(_, v) => setFreq(toFreq(v as number))} aria-label={t('Tần số')} />
          </Stack>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {[50, 100, 440, 1000, 5000, 10000, 15000].map((f) => (
              <Button key={f} size="small" variant={freq === f ? 'contained' : 'text'} onClick={() => setFreq(f)}>
                {formatHz(f)}
              </Button>
            ))}
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: { sm: 'center' } }}>
            <PlayStop active={playing === 'tone'} onPlay={playTone} onStop={stop} label={t('Phát')} />
            <ToggleButtonGroup exclusive size="small" value={wave} onChange={(_, v) => v && setWave(v)}>
              <ToggleButton value="sine">{t('Sin')}</ToggleButton>
              <ToggleButton value="square">{t('Vuông')}</ToggleButton>
              <ToggleButton value="triangle">{t('Tam giác')}</ToggleButton>
              <ToggleButton value="sawtooth">{t('Răng cưa')}</ToggleButton>
            </ToggleButtonGroup>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={toneChannel}
              onChange={(_, v) => {
                if (!v) return
                setToneChannel(v)
                if (playing === 'tone') stop()
              }}
            >
              <ToggleButton value="left">{t('Trái')}</ToggleButton>
              <ToggleButton value="both">{t('Cả hai')}</ToggleButton>
              <ToggleButton value="right">{t('Phải')}</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Stack>
      </Section>

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
        <Section title={t('Nhiễu hồng')}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mb: 1.5 }}>
            <PlayStop active={playing === 'pink-left'} onPlay={() => playNoise('pink-left', 'left')} onStop={stop} label={t('Trái')} />
            <PlayStop active={playing === 'pink-both'} onPlay={() => playNoise('pink-both', 'both')} onStop={stop} label={t('Cả hai')} />
            <PlayStop active={playing === 'pink-right'} onPlay={() => playNoise('pink-right', 'right')} onStop={stop} label={t('Phải')} />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {t('Nhiễu hồng có năng lượng đều theo quãng tám — dùng để so độ to giữa hai loa, chỉnh vị trí loa hoặc nghe tiếng rè.')}
          </Typography>
        </Section>
        <Section title={t('Kiểm tra pha')}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mb: 1.5 }}>
            <PlayStop active={playing === 'phase-in'} onPlay={() => playNoise('phase-in', 'both')} onStop={stop} label={t('Cùng pha')} />
            <PlayStop active={playing === 'phase-out'} onPlay={() => playNoise('phase-out', 'both', true)} onStop={stop} label={t('Ngược pha')} />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {t('Ngồi giữa hai loa. "Cùng pha" phải nghe tập trung ở giữa, đầy tiếng trầm; "Ngược pha" nghe loãng, lan ra hai bên, hụt bass. Nếu "Cùng pha" lại nghe như "Ngược pha" → một loa bị đấu ngược cực +/−.')}
          </Typography>
        </Section>
      </Box>
    </Stack>
  )
}

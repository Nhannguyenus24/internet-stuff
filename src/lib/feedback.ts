import { language } from '../i18n/index.ts'

/**
 * Gửi góp ý tới /api/feedback (Cloudflare Pages Function → D1, xem functions/api/feedback.ts).
 * Có VITE_TURNSTILE_SITE_KEY lúc build thì kèm mã Turnstile để chặn bot.
 */
export const TURNSTILE_SITE_KEY: string | undefined = import.meta.env.VITE_TURNSTILE_SITE_KEY || undefined

export interface FeedbackInput {
  rating: 1 | -1 | null
  message: string
  /** id công cụ đang mở, null ở trang chủ */
  tool: string | null
  /** đường dẫn trong app, không kèm mã ngôn ngữ (vd "/code/ide") */
  path: string
  /** ô bẫy cho bot — người thật không thấy nên luôn rỗng */
  website: string
  turnstileToken?: string
}

export type FeedbackError = 'rate' | 'captcha' | 'network' | 'server'

export async function sendFeedback(input: FeedbackInput): Promise<void> {
  let res: Response
  try {
    res = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...input, lang: language().code, version: __APP_VERSION__ }),
    })
  } catch {
    throw new Error('network' satisfies FeedbackError)
  }
  if (res.ok) return
  throw new Error((res.status === 429 ? 'rate' : res.status === 403 ? 'captcha' : 'server') satisfies FeedbackError)
}

declare global {
  interface Window {
    turnstile?: {
      render(el: HTMLElement, opts: { sitekey: string; callback: (token: string) => void; 'expired-callback'?: () => void; size?: string }): string
      remove(id: string): void
    }
  }
}

let turnstileScript: Promise<void> | null = null
/** Nạp mã Turnstile của Cloudflare một lần, chỉ khi người dùng mở hộp thoại góp ý. */
export function loadTurnstile(): Promise<void> {
  turnstileScript ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => {
      turnstileScript = null
      reject(new Error('turnstile'))
    }
    document.head.appendChild(s)
  })
  return turnstileScript
}

// ---------- Cửa sổ nhỏ hỏi góp ý (FeedbackPrompt): "lâu lâu" mới hiện ----------

const PROMPT_KEY = 'internet-stuff-feedback-prompt'
const DAY = 24 * 60 * 60 * 1000
/** Đã hiện (dù bấm gì hay đóng) → đợi chừng này mới hỏi lại */
const AFTER_SHOWN = 7 * DAY
/** Đã gửi góp ý → không làm phiền lâu hơn */
const AFTER_SENT = 30 * DAY
/** Phải ở trên một trang công cụ chừng này mới hỏi — tức là đã thật sự dùng nó */
export const PROMPT_DELAY_MS = 45 * 1000

interface PromptState {
  shownAt?: number
  sentAt?: number
}

function readPrompt(): PromptState {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(PROMPT_KEY) ?? '{}')
    return v && typeof v === 'object' ? (v as PromptState) : {}
  } catch {
    return {}
  }
}

function writePrompt(patch: PromptState): void {
  try {
    localStorage.setItem(PROMPT_KEY, JSON.stringify({ ...readPrompt(), ...patch }))
  } catch {
    // không lưu được thì thôi
  }
}

/** Đến lúc được hỏi chưa? Không đọc được localStorage thì coi như chưa, để khỏi hỏi lại mỗi lần tải trang. */
export function promptDue(now = Date.now()): boolean {
  try {
    localStorage.getItem(PROMPT_KEY)
  } catch {
    return false
  }
  const { shownAt = 0, sentAt = 0 } = readPrompt()
  return now - shownAt >= AFTER_SHOWN && now - sentAt >= AFTER_SENT
}

export const markPromptShown = () => writePrompt({ shownAt: Date.now() })
export const markFeedbackSent = () => writePrompt({ sentAt: Date.now() })

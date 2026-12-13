import { t } from '../../../i18n/index.ts'

export type Level = 'pass' | 'warn' | 'fail' | 'info'

export const LEVEL_COLOR = { pass: 'success', warn: 'warning', fail: 'error', info: 'info' } as const

export const LEVEL_LABEL: Record<Level, string> = {
  pass: t('Đạt'),
  warn: t('Cần xem lại'),
  fail: t('Không đạt'),
  info: t('Thông tin'),
}

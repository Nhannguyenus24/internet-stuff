export type CssMode = 'scss' | 'sass' | 'less' | 'css-scss' | 'css-less'

export interface CssModeDef {
  id: CssMode
  label: string
  /** Biên dịch ra CSS (true) hay đổi CSS sang cú pháp tiền xử lý (false) */
  compile: boolean
  inputLabel: string
  outputLabel: string
  inputExt: string
  outputExt: string
}

export const CSS_MODES: CssModeDef[] = [
  { id: 'scss', label: 'SCSS → CSS', compile: true, inputLabel: 'SCSS', outputLabel: 'CSS', inputExt: 'scss', outputExt: 'css' },
  { id: 'sass', label: 'Sass (thụt lề) → CSS', compile: true, inputLabel: 'Sass (cú pháp thụt lề)', outputLabel: 'CSS', inputExt: 'sass', outputExt: 'css' },
  { id: 'less', label: 'LESS → CSS', compile: true, inputLabel: 'LESS', outputLabel: 'CSS', inputExt: 'less', outputExt: 'css' },
  { id: 'css-scss', label: 'CSS → SCSS', compile: false, inputLabel: 'CSS', outputLabel: 'SCSS', inputExt: 'css', outputExt: 'scss' },
  { id: 'css-less', label: 'CSS → LESS', compile: false, inputLabel: 'CSS', outputLabel: 'LESS', inputExt: 'css', outputExt: 'less' },
]

export interface CssRequest {
  mode: CssMode
  source: string
  compressed: boolean
}

export type CssResult =
  | { ok: true; output: string; warnings: string[] }
  | { ok: false; message: string; line?: number; column?: number }

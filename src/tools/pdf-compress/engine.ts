export interface CompressOptions {
  /** Độ phân giải tối đa của ảnh trong PDF (điểm ảnh / inch) */
  dpi: number
  /** Chất lượng JPEG 1–100 */
  quality: number
  grayscale: boolean
}

export interface Level extends Pick<CompressOptions, 'dpi' | 'quality'> {
  id: string
  label: string
  hint: string
}

export const LEVELS: Level[] = [
  { id: 'light', label: 'Nhẹ', hint: 'Gần như không đổi, hợp để in', dpi: 220, quality: 88 },
  { id: 'balanced', label: 'Cân bằng', hint: 'Khuyên dùng — đọc trên màn hình rất nét', dpi: 150, quality: 75 },
  { id: 'strong', label: 'Mạnh', hint: 'Nhỏ hơn nhiều, ảnh hơi mềm', dpi: 110, quality: 60 },
  { id: 'extreme', label: 'Tối đa', hint: 'Nhỏ nhất, ảnh giảm chất lượng rõ', dpi: 72, quality: 40 },
]

/** Các nấc thử lần lượt ở chế độ "đạt dung lượng mục tiêu" */
export const TARGET_LADDER: Pick<CompressOptions, 'dpi' | 'quality'>[] = [
  ...LEVELS,
  { dpi: 50, quality: 25 },
]

/** Chất lượng JPEG (1–100) → QFactor của Ghostscript (nhỏ hơn = đẹp hơn) */
function qFactor(quality: number): string {
  const q = Math.min(100, Math.max(1, quality))
  return Math.max(0.02, q < 50 ? 50 / q : 2 - q / 50).toFixed(3)
}

export function buildArgs(o: CompressOptions, input: string, output: string): string[] {
  const dict = `<< /QFactor ${qFactor(o.quality)} /Blend 1 /HSamples [2 1 1 2] /VSamples [2 1 1 2] >>`
  const perChannel = (['Color', 'Gray'] as const).flatMap((k) => [
    `-dDownsample${k}Images=true`,
    `-d${k}ImageDownsampleType=/Bicubic`,
    `-d${k}ImageResolution=${o.dpi}`,
    `-d${k}ImageDownsampleThreshold=1.0`,
    `-dAutoFilter${k}Images=false`,
    `-d${k}ImageFilter=/DCTEncode`,
  ])
  return [
    '-sDEVICE=pdfwrite',
    '-dCompatibilityLevel=1.5',
    '-dNOPAUSE',
    '-dBATCH',
    '-dSAFER',
    '-dPDFSETTINGS=/ebook',
    '-dDetectDuplicateImages=true',
    '-dCompressFonts=true',
    '-dSubsetFonts=true',
    '-dAutoRotatePages=/None',
    '-dPassThroughJPEGImages=false',
    ...perChannel,
    '-dDownsampleMonoImages=true',
    '-dMonoImageDownsampleType=/Subsample',
    `-dMonoImageResolution=${Math.max(o.dpi * 2, 300)}`,
    '-dMonoImageDownsampleThreshold=1.0',
    ...(o.grayscale
      ? ['-sColorConversionStrategy=Gray', '-dProcessColorModel=/DeviceGray']
      : []),
    `-sOutputFile=${output}`,
    '-c',
    `<< /ColorImageDict ${dict} /GrayImageDict ${dict} /ColorACSImageDict ${dict} /GrayACSImageDict ${dict} >> setdistillerparams`,
    '-f',
    input,
  ]
}

export type WorkerRequest = { id: number; file: File; options: CompressOptions }

export type WorkerResponse =
  | { id: number; type: 'progress'; page: number; total: number }
  | { id: number; type: 'done'; buffer: ArrayBuffer }
  | { id: number; type: 'error'; message: string }

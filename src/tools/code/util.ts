export const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

/** Số byte UTF-8 của một chuỗi. */
export const byteLength = (s: string) => new TextEncoder().encode(s).length

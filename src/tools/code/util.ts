export { MONO } from '../../theme.ts'

/** Số byte UTF-8 của một chuỗi. */
export const byteLength = (s: string) => new TextEncoder().encode(s).length

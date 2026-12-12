export type BumpLevel = 'major' | 'minor' | 'patch'
export function latestTag(): string | null
export function bump(version: string, level: BumpLevel): string
export function levelFromMessages(messages: string[]): BumpLevel
export function commitsSince(tag: string | null): string[]
export function nextVersion(forced?: BumpLevel | 'auto'): {
  previous: string | null
  base: string
  level: BumpLevel
  version: string
  commits: number
}

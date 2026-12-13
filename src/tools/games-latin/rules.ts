/** Phát hiện vi phạm luật trên lưới người chơi đang điền (không cần biết đáp án). */
import { buildUnits, cageSatisfied, clueLine, visibleCount, type Puzzle } from './model.ts'

export interface Conflicts {
  cells: Set<number>
  cages: Set<number>
  clues: Set<number>
}

export function findConflicts(p: Puzzle, values: number[]): Conflicts {
  const cells = new Set<number>()
  const cages = new Set<number>()
  const clues = new Set<number>()
  for (const u of buildUnits(p.n, p.box)) {
    const byVal = new Map<number, number[]>()
    for (const c of u) if (values[c]) byVal.set(values[c], [...(byVal.get(values[c]) ?? []), c])
    for (const list of byVal.values()) if (list.length > 1) list.forEach((c) => cells.add(c))
  }
  p.cages.forEach((cg, ci) => {
    const vals = cg.cells.map((c) => values[c])
    const filled = vals.filter(Boolean)
    if (p.distinctCages) {
      const seen = new Map<number, number>()
      cg.cells.forEach((c) => {
        if (!values[c]) return
        if (seen.has(values[c])) {
          cells.add(c)
          cells.add(seen.get(values[c])!)
          cages.add(ci)
        } else seen.set(values[c], c)
      })
    }
    if (filled.length === vals.length) {
      if (!cageSatisfied(cg.op, cg.target, vals, p.hideOps)) cages.add(ci)
    } else if (cg.op === '+' && !p.hideOps && filled.reduce((a, b) => a + b, 0) >= cg.target) cages.add(ci)
  })
  for (const th of p.thermos)
    for (let i = 0; i < th.length; i++)
      for (let j = i + 1; j < th.length; j++) {
        const a = values[th[i]]
        const b = values[th[j]]
        if (a && b && b - a < j - i) {
          cells.add(th[i])
          cells.add(th[j])
        }
      }
  if (p.clues)
    p.clues.forEach((clue, k) => {
      if (!clue) return
      const line = clueLine(p.n, k).map((c) => values[c])
      if (line.every(Boolean) && visibleCount(line) !== clue) clues.add(k)
      else {
        // đã điền một phần mà số toà nhà thấy được đã vượt gợi ý (tính từ mép, chỉ phần liền mạch)
        const prefix: number[] = []
        for (const v of line) {
          if (!v) break
          prefix.push(v)
        }
        if (visibleCount(prefix) > clue) clues.add(k)
      }
    })
  return { cells, cages, clues }
}

/** Các ô cùng hàng, cột hoặc khối với ô `i`. */
export function peersOf(p: Puzzle, i: number): number[] {
  const out = new Set<number>()
  for (const u of buildUnits(p.n, p.box)) if (u.includes(i)) u.forEach((c) => c !== i && out.add(c))
  return [...out]
}

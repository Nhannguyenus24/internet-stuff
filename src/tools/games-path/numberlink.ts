/**
 * Numberlink (nối số): bộ giải và bộ tạo đề.
 *
 * Luật: nối mỗi cặp số giống nhau bằng một đường đi qua các ô kề cạnh; các đường không cắt, không chồng lên nhau
 * và phải phủ kín mọi ô của bảng.
 *
 * Bộ giải: tìm kiếm theo chiều sâu, mỗi bước kéo dài một "đầu" đường (đầu có ít nước đi nhất trước), cắt tỉa bằng
 * - ô trống cụt (ít hơn 2 ô kề còn dùng được), ô trống chỉ còn đúng 2 ô kề mà một là đầu đường → đầu đó buộc phải đi vào;
 * - vùng trống không màu nào chạm được cả hai đầu, hoặc một màu mà hai đầu không cùng chạm một vùng.
 * Mỗi nhánh chọn một đầu rồi thử mọi ô kế tiếp của nó nên mỗi lời giải chỉ được đếm đúng một lần.
 *
 * Bộ tạo đề: phủ bảng bằng các đường ngẫu nhiên (ghép dần các đường ngắn, không cho đường nào tự chạm vào mình
 * ngoài hai ô liền nhau — điều kiện giúp lời giải duy nhất), rồi dùng bộ giải kiểm tra đề có đúng một lời giải.
 */
import { Budget, randInt, shuffle, type Rand } from './rng.ts'

export interface NumberlinkPuzzle {
  w: number
  h: number
  /** Hai đầu của mỗi cặp (chỉ số ô = hàng × w + cột) */
  pairs: [number, number][]
  /** Lời giải: đường của từng cặp, đi từ pairs[i][0] tới pairs[i][1] */
  paths: number[][]
}

export type NumberlinkLevel = 'easy' | 'medium' | 'hard'

export function neighbors(w: number, h: number): number[][] {
  const out: number[][] = []
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const list: number[] = []
      if (r > 0) list.push((r - 1) * w + c)
      if (c < w - 1) list.push(r * w + c + 1)
      if (r < h - 1) list.push((r + 1) * w + c)
      if (c > 0) list.push(r * w + c - 1)
      out.push(list)
    }
  }
  return out
}

export interface NumberlinkSolveResult {
  /** Số lời giải tìm được (dừng khi đạt `limit`) */
  count: number
  /** Lời giải đầu tiên tìm được */
  paths: number[][] | null
  /** Hết ngân sách tìm kiếm trước khi kết luận */
  aborted: boolean
}

class Abort extends Error {}

export function solveNumberlink(
  w: number,
  h: number,
  pairs: [number, number][],
  limit = 2,
  budget = new Budget(400_000),
): NumberlinkSolveResult {
  const n = w * h
  const adj = neighbors(w, h)
  const P = pairs.length
  const color = new Int16Array(n) // 0 = trống, k+1 = màu k
  const from = new Int32Array(n).fill(-1)
  const tip = new Int32Array(2 * P)
  const done = new Uint8Array(P)
  /** isTip[cell] = 2k+side+1 nếu ô đó đang là đầu đường của màu k chưa xong */
  const isTip = new Int32Array(n)
  let empty = n
  for (let k = 0; k < P; k++) {
    for (let s = 0; s < 2; s++) {
      const cell = pairs[k][s]
      color[cell] = k + 1
      tip[2 * k + s] = cell
      isTip[cell] = 2 * k + s + 1
      empty--
    }
  }
  let count = 0
  let first: number[][] | null = null
  const region = new Int32Array(n)
  const queue = new Int32Array(n)
  const forced = new Int32Array(2 * P)

  const record = () => {
    count++
    if (first) return
    first = []
    for (let k = 0; k < P; k++) {
      const a: number[] = []
      for (let x = tip[2 * k]; x !== -1; x = from[x]) a.push(x)
      const b: number[] = []
      for (let x = tip[2 * k + 1]; x !== -1; x = from[x]) b.push(x)
      first.push([...a.reverse(), ...b])
    }
  }

  /** Kiểm tra trạng thái còn hy vọng; điền `forced` cho các đầu buộc phải đi vào một ô. Trả về false nếu cụt. */
  const feasible = (): boolean => {
    forced.fill(-1)
    // ô trống cụt / ô ép buộc
    for (let x = 0; x < n; x++) {
      if (color[x]) continue
      let avail = 0
      let t1 = 0
      let t2 = 0
      for (const y of adj[x]) {
        if (!color[y]) avail++
        else if (isTip[y]) {
          avail++
          if (!t1) t1 = isTip[y]
          else t2 = isTip[y]
        }
      }
      if (avail < 2) return false
      if (avail === 2 && t1) {
        if (t2) {
          // hai đầu: phải cùng màu (ô này nối chúng lại)
          if (((t1 - 1) >> 1) !== ((t2 - 1) >> 1)) return false
        } else {
          const ti = t1 - 1
          if (forced[ti] !== -1 && forced[ti] !== x) return false
          forced[ti] = x
        }
      }
    }
    // vùng trống
    region.fill(0)
    let regions = 0
    for (let x = 0; x < n; x++) {
      if (color[x] || region[x]) continue
      regions++
      let qh = 0
      let qt = 0
      queue[qt++] = x
      region[x] = regions
      while (qh < qt) {
        const y = queue[qh++]
        for (const z of adj[y]) {
          if (!color[z] && !region[z]) {
            region[z] = regions
            queue[qt++] = z
          }
        }
      }
    }
    if (regions === 0) {
      // không còn ô trống: mọi màu chưa xong phải có hai đầu kề nhau
      for (let k = 0; k < P; k++) {
        if (done[k]) continue
        if (!adj[tip[2 * k]].includes(tip[2 * k + 1])) return false
      }
      return true
    }
    const covered = new Uint8Array(regions + 1)
    const seenA = new Uint8Array(regions + 1)
    for (let k = 0; k < P; k++) {
      if (done[k]) continue
      const a = tip[2 * k]
      const b = tip[2 * k + 1]
      seenA.fill(0)
      for (const y of adj[a]) if (!color[y]) seenA[region[y]] = 1
      let ok = adj[a].includes(b)
      for (const y of adj[b]) {
        if (!color[y] && seenA[region[y]]) {
          covered[region[y]] = 1
          ok = true
        }
      }
      if (!ok) return false
    }
    for (let r = 1; r <= regions; r++) if (!covered[r]) return false
    return true
  }

  const dfs = (): void => {
    if (budget.tick()) throw new Abort()
    let allDone = true
    for (let k = 0; k < P; k++) if (!done[k]) allDone = false
    if (allDone) {
      if (empty === 0) record()
      return
    }
    if (!feasible()) return
    // chọn đầu đường ít lựa chọn nhất
    let best = -1
    let bestCount = 99
    for (let k = 0; k < P && bestCount > 1; k++) {
      if (done[k]) continue
      for (let s = 0; s < 2; s++) {
        const ti = 2 * k + s
        let c: number
        if (forced[ti] !== -1) c = 1
        else {
          c = 0
          for (const y of adj[tip[ti]]) if (!color[y]) c++
          if (adj[tip[ti]].includes(tip[ti ^ 1])) c++
        }
        if (c === 0) return
        if (c < bestCount) {
          bestCount = c
          best = ti
        }
      }
    }
    const k = best >> 1
    const t = tip[best]
    const other = tip[best ^ 1]
    const moves = forced[best] !== -1 ? [forced[best]] : adj[t].filter((y) => !color[y] || y === other)
    for (const y of moves) {
      if (y === other) {
        done[k] = 1
        isTip[t] = 0
        isTip[other] = 0
        dfs()
        isTip[t] = best + 1
        isTip[other] = (best ^ 1) + 1
        done[k] = 0
      } else {
        color[y] = k + 1
        from[y] = t
        tip[best] = y
        isTip[t] = 0
        isTip[y] = best + 1
        empty--
        dfs()
        empty++
        isTip[y] = 0
        isTip[t] = best + 1
        tip[best] = t
        from[y] = -1
        color[y] = 0
      }
      if (count >= limit) return
    }
  }

  try {
    dfs()
  } catch (e) {
    if (e instanceof Abort) return { count, paths: first, aborted: true }
    throw e
  }
  return { count, paths: first, aborted: false }
}

/**
 * Phủ bảng bằng các đường ngẫu nhiên. Ghép dần các đường (ban đầu mỗi ô là một đường) qua hai đầu kề nhau,
 * chỉ khi đường mới không tự chạm vào mình ngoài chỗ nối (điều kiện giúp lời giải duy nhất) và không dài quá
 * `maxLen`. Trả về null nếu còn sót đường ngắn hơn 3 ô.
 */
export function randomCover(w: number, h: number, rand: Rand, maxLen: number): number[][] | null {
  const n = w * h
  const adj = neighbors(w, h)
  const paths = new Map<number, number[]>()
  const pathOf = new Int32Array(n)
  for (let x = 0; x < n; x++) {
    paths.set(x, [x])
    pathOf[x] = x
  }
  const len = (x: number) => paths.get(pathOf[x])!.length
  const isEnd = (x: number) => {
    const p = paths.get(pathOf[x])!
    return p[0] === x || p[p.length - 1] === x
  }
  const canMerge = (e: number, x: number) => {
    const P = paths.get(pathOf[e])!
    const Q = paths.get(pathOf[x])!
    if (P.length + Q.length > maxLen) return false
    const swap = P.length > Q.length
    const small = swap ? Q : P
    const big = swap ? pathOf[e] : pathOf[x]
    const se = swap ? x : e
    const bx = swap ? e : x
    for (const a of small) {
      for (const b of adj[a]) {
        if (pathOf[b] === big && !(a === se && b === bx)) return false
      }
    }
    return true
  }
  for (;;) {
    const cands: [number, number][] = []
    for (const [, p] of paths) {
      const ends = p.length === 1 ? [p[0]] : [p[0], p[p.length - 1]]
      for (const e of ends) {
        for (const x of adj[e]) {
          // mỗi cặp đầu kề nhau chỉ xét một lần (từ ô có chỉ số lớn hơn)
          if (x < e && pathOf[x] !== pathOf[e] && isEnd(x) && canMerge(e, x)) cands.push([e, x])
        }
      }
    }
    if (!cands.length) break
    // ưu tiên ghép đường ngắn để tránh còn sót đường 1–2 ô
    const short = cands.filter(([e, x]) => Math.min(len(e), len(x)) <= 2)
    const pool = short.length ? short : cands
    const [e, x] = pool[randInt(rand, pool.length)]
    const P = paths.get(pathOf[e])!
    const Q = paths.get(pathOf[x])!
    const a = P[P.length - 1] === e ? P : [...P].reverse()
    const b = Q[0] === x ? Q : [...Q].reverse()
    const merged = [...a, ...b]
    const id = pathOf[e]
    paths.delete(pathOf[x])
    paths.set(id, merged)
    for (const c of merged) pathOf[c] = id
  }
  const out = [...paths.values()]
  if (out.some((p) => p.length < 3)) return null
  return out
}

/**
 * Tạo một đề có đúng một lời giải. Độ khó: đề dễ giới hạn độ dài mỗi đường (nhiều cặp ngắn) và chọn đề bộ giải
 * xử lý nhanh nhất trong vài đề; đề khó chọn đề bộ giải phải tìm nhiều nhất.
 */
export function generateNumberlink(size: number, level: NumberlinkLevel, rand: Rand): NumberlinkPuzzle {
  const w = size
  const h = size
  const n = w * h
  const maxLen = level === 'easy' ? Math.max(5, Math.round(n * 0.1)) : n
  const want = level === 'medium' ? 1 : size >= 11 ? 2 : 3
  let best: { puzzle: NumberlinkPuzzle; effort: number } | null = null
  let found = 0
  for (let attempt = 0; found < want; attempt++) {
    const cover = randomCover(w, h, rand, attempt > 2000 ? n : maxLen)
    if (!cover) continue
    shuffle(rand, cover)
    const pairs = cover.map((p) => [p[0], p[p.length - 1]] as [number, number])
    const budget = new Budget(60_000 + 1500 * n)
    const res = solveNumberlink(w, h, pairs, 2, budget)
    if (res.aborted || res.count !== 1) continue
    found++
    // càng ít cặp, bộ giải càng phải thử nhiều → càng khó
    const effort = budget.nodes / n + (n / pairs.length) * 2
    if (!best || (level === 'easy' ? effort < best.effort : effort > best.effort)) {
      best = { puzzle: { w, h, pairs, paths: cover }, effort }
    }
  }
  return best!.puzzle
}

/** Họa tiết ngày lễ: phần bên trong <svg viewBox="0 0 24 24">, vẽ tay, màu đủ nổi trên cả nền sáng lẫn nền tối. */

const each = (n: number, draw: (deg: number) => string) => Array.from({ length: n }, (_, i) => draw((i * 360) / n)).join('')

const blossom = (petal: string, edge: string, heart: string) =>
  each(5, (a) => `<ellipse cx="12" cy="6.6" rx="4" ry="5" fill="${petal}" stroke="${edge}" stroke-width=".7" transform="rotate(${a} 12 12)"/>`) +
  each(5, (a) => `<path d="M12 12V8.2" stroke="${heart}" stroke-width=".8" transform="rotate(${a + 36} 12 12)"/>`) +
  `<circle cx="12" cy="12" r="2" fill="${heart}"/>`

const starPath = (cx: number, cy: number, r: number) =>
  'M' +
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * i) / 5 - Math.PI / 2
    const k = i % 2 ? r * 0.42 : r
    return `${(cx + k * Math.cos(a)).toFixed(2)} ${(cy + k * Math.sin(a)).toFixed(2)}`
  }).join('L') +
  'z'

const bauble = (fill: string, shine: string) =>
  `<rect x="10" y="2" width="4" height="4" rx="1" fill="#c9952b"/><circle cx="12" cy="13.5" r="8.5" fill="${fill}"/><path d="M4 12q8 4 16 0" stroke="${shine}" stroke-width="1.6" fill="none"/><circle cx="9" cy="9.5" r="1.5" fill="#fff" opacity=".7"/>`

const heart = (fill: string) =>
  `<path d="M12 21C5 15.5 2.5 12 2.5 8.4A5 5 0 0 1 12 6a5 5 0 0 1 9.5 2.400C21.5 12 19 15.5 12 21z" fill="${fill}"/>`

const balloon = (fill: string) =>
  `<path d="M12 18q-2 2 0 5" stroke="#8a919c" fill="none"/><path d="M10.5 18.500h3L12 16z" fill="${fill}"/><ellipse cx="12" cy="9" rx="6.5" ry="8" fill="${fill}"/><ellipse cx="9.5" cy="6" rx="1.3" ry="2" fill="#fff" opacity=".6"/>`

const confetti = (a: string, b: string) =>
  `<rect x="5" y="6" width="9" height="4" rx="1" fill="${a}" transform="rotate(35 9 8)"/><rect x="13" y="14" width="6" height="3" rx="1" fill="${b}" transform="rotate(-25 16 15)"/>`

export const MOTIFS = {
  mai: blossom('#fbc926', '#d99a06', '#b4530a'),
  dao: blossom('#f79ab8', '#e0628c', '#b3204f'),
  lixi: `<rect x="5.5" y="2" width="13" height="20" rx="1.5" fill="#d62f2f"/><path d="M5.5 3.500L12 10l6.5-6.5" fill="#b01f1f"/><circle cx="12" cy="12" r="3.3" fill="#f9c833"/><path d="M12 10.200v3.600M10.2 12h3.6" stroke="#b01f1f"/>`,
  lantern: `<path d="M12 0v3M12 19v5M10 20v3M14 20v3" stroke="#d99a06" stroke-width="1.2"/><ellipse cx="12" cy="11" rx="9" ry="7.5" fill="#d62f2f"/><path d="M12 3.500q-6 7.5 0 15M12 3.500q6 7.5 0 15" stroke="#f48a6a" fill="none"/><rect x="8" y="2.5" width="8" height="2.5" rx=".8" fill="#f0b429"/><rect x="8" y="17" width="8" height="2.5" rx=".8" fill="#f0b429"/>`,
  banhchung: `<rect x="3" y="3" width="18" height="18" rx="2" fill="#3f8a3a"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18" stroke="#e8d9a0" stroke-width="1.3"/>`,
  star: `<path d="${starPath(12, 12.5, 11)}" fill="#f5b91f"/>`,
  starlantern: `<circle cx="12" cy="12" r="10.7" fill="none" stroke="#2f9e62" stroke-width="1.6"/><path d="${starPath(12, 12, 10)}" fill="#e23b3b"/><circle cx="12" cy="12" r="2.4" fill="#fbc926"/>`,
  mooncake: each(10, (a) => `<circle cx="12" cy="3.8" r="2.9" fill="#b8691c" transform="rotate(${a} 12 12)"/>`) + `<circle cx="12" cy="12" r="8.5" fill="#d98a35"/><path d="${starPath(12, 12, 5)}" fill="#a65a14"/>`,
  moon: `<path d="M15 2a10 10 0 1 0 7 14A9 9 0 0 1 15 2z" fill="#f2b632"/>`,
  tree: `<rect x="10.5" y="19" width="3" height="4" fill="#8a5a2b"/><path d="M12 2l5 7h-2.500l4 5.500H16l4 5H4l4-5H5.500l4-5.500H7z" fill="#2c8a4b"/><circle cx="10" cy="11" r="1.2" fill="#e23b3b"/><circle cx="14" cy="13.5" r="1.2" fill="#fbc926"/><circle cx="9.5" cy="16.8" r="1.2" fill="#5fb2f0"/><path d="${starPath(12, 2.6, 2.6)}" fill="#fbc926"/>`,
  bauble: bauble('#d62f2f', '#ffd1c4'),
  baubleGreen: bauble('#2c8a4b', '#c8f0d0'),
  snow: `<g stroke="#74b3ea" stroke-width="1.5" stroke-linecap="round" fill="none">${each(6, (a) => `<path d="M12 12V2M12 6L9.5 3.800M12 6l2.5-2.2" transform="rotate(${a} 12 12)"/>`)}</g>`,
  firework: each(10, (a) => `<path d="M12 8V2" stroke="${['#e23b3b', '#f5b91f', '#3b8fe0'][Math.round(a / 36) % 3]}" stroke-width="1.8" stroke-linecap="round" transform="rotate(${a} 12 12)"/>`) + '<circle cx="12" cy="12" r="1.8" fill="#f5b91f"/>',
  balloon: balloon('#e2503b'),
  balloonBlue: balloon('#3b8fe0'),
  confetti: confetti('#e2503b', '#f5b91f'),
  confettiBlue: confetti('#3b8fe0', '#2fa866'),
  heart: heart('#dc3558'),
  heartPink: heart('#f58aa8'),
  tulip: `<path d="M12 11v12" stroke="#3f8a3a" stroke-width="1.8"/><path d="M12 21q-6-1-6.5-6.500Q11 15 12 21z" fill="#4fa34a"/><path d="M6.5 2.500L9.5 5 12 1l2.5 4 3-2.500V8a5.5 5.5 0 0 1-11 0z" fill="#e5487a"/>`,
  flag: `<rect x="1" y="4" width="22" height="15" rx=".8" fill="#da251d"/><path d="${starPath(12, 11.8, 5.2)}" fill="#ffde2e"/>`,
  pumpkin: `<path d="M12 7q-.5-3.5 2.5-5" stroke="#4d8a3a" stroke-width="2" fill="none"/><ellipse cx="6.8" cy="14" rx="5.3" ry="7" fill="#e87516"/><ellipse cx="17.2" cy="14" rx="5.3" ry="7" fill="#e87516"/><ellipse cx="12" cy="14" rx="5.5" ry="7.5" fill="#f58d2c"/><path d="M6.5 12.500l2-3 2 3zM13.5 12.500l2-3 2 3zM6 15.500q6 5.5 12 0l-2 .3-1 1.2-1.2-.800h-3.600L9 17l-1-1.200z" fill="#4a2208"/>`,
  bat: `<path d="M12 9l1.5-2 .5 2.500Q17 5 23 6q-3 2.5-2.5 6-2.5-1.2-4 1-2-.5-4.5 4.500Q9.5 12.5 7.5 13q-1.5-2.2-4-1Q4 8.5 1 6q6-1 9 3.500L10.5 7z" fill="#7a5bb0"/>`,
  book: `<path d="M12 6Q8 3 2 4v14q6-1 10 2 4-3 10-2V4q-6-1-10 2z" fill="#3b7fc4"/><path d="M12 7.500Q8.5 5 4 5.500v10.700q4.5-.5 8 1.8 3.5-2.3 8-1.800V5.500Q15.5 5 12 7.500z" fill="#fdf6e3"/><path d="M12 7.500V18" stroke="#3b7fc4"/>`,
} satisfies Record<string, string>

export type MotifName = keyof typeof MOTIFS

const uri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`

export const motifUri = (name: MotifName) => uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${MOTIFS[name]}</svg>`)

/** Một đoạn dây treo lặp ngang: mỗi nhịp dây rộng 120, cao 40, treo 3 họa tiết. */
export function garlandUri(names: MotifName[]): string {
  // Số nhịp vừa đủ để 3 × nhịp chia hết cho số họa tiết, nhờ vậy lặp lại không lệch
  const spans = names.length % 3 === 0 ? names.length / 3 : names.length
  const W = 120
  const parts = Array.from({ length: spans }, (_, s) => {
    const x0 = s * W
    const hung = [[20, 8.7], [60, 13], [100, 8.7]]
      .map(([x, y], i) => `<svg x="${x0 + x - 10}" y="${y}" width="20" height="20" viewBox="0 0 24 24">${MOTIFS[names[(s * 3 + i) % names.length]]}</svg>`)
      .join('')
    return `<path d="M${x0} 1Q${x0 + W / 2} 25 ${x0 + W} 1" fill="none" stroke="#8a919c" stroke-width="1.3"/>${hung}`
  })
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${spans * W}" height="36" viewBox="0 0 ${spans * W} 36">${parts.join('')}</svg>`)
}

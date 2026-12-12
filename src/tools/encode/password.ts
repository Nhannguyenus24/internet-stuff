/** Sinh mật khẩu / cụm mật khẩu bằng crypto.getRandomValues, không lệch phân phối (rejection sampling). */

/** Số nguyên ngẫu nhiên đều trong [0, n). */
export function randomInt(n: number): number {
  if (n <= 0 || n > 2 ** 32) throw new RangeError('n')
  const limit = 2 ** 32 - (2 ** 32 % n) // bỏ phần dư để mọi giá trị có xác suất như nhau
  const buf = new Uint32Array(1)
  for (;;) {
    crypto.getRandomValues(buf)
    if (buf[0] < limit) return buf[0] % n
  }
}

export const SETS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.<>/?~',
} as const

export type SetName = keyof typeof SETS
const AMBIGUOUS = /[O0oIl1|`'"]/g

export interface PasswordOptions {
  length: number
  sets: Record<SetName, boolean>
  excludeAmbiguous: boolean
}

function pools(o: PasswordOptions): string[] {
  return (Object.keys(SETS) as SetName[])
    .filter((k) => o.sets[k])
    .map((k) => (o.excludeAmbiguous ? SETS[k].replace(AMBIGUOUS, '') : SETS[k]))
    .filter(Boolean)
}

export function alphabetSize(o: PasswordOptions): number {
  return pools(o).join('').length
}

/** Mỗi nhóm đã chọn có ít nhất một ký tự; vị trí được xáo đều. */
export function generatePassword(o: PasswordOptions): string {
  const ps = pools(o)
  if (ps.length === 0) return ''
  const all = ps.join('')
  const chars: string[] = []
  if (o.length >= ps.length) for (const p of ps) chars.push(p[randomInt(p.length)])
  while (chars.length < o.length) chars.push(all[randomInt(all.length)])
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

const WORDS = [
  ...new Set(
    `able acid acorn actor agent aisle alarm album alert alien alley alpha amber angle ankle apple april apron arena
    argue armor arrow aspen atlas atom attic audio autumn avid awake badge bagel baker balmy bamboo banjo barn basil
    basin batch beach beard beast bench berry bingo birch blade blank blaze blend bloom blues board boat bonus booth
    brave bread brick bride brook broom brush bubble buddy bugle bunch cabin cable cactus camel candy canoe canvas
    cargo carrot cedar chalk charm cheek chef cherry chess chief chili chord cider cinema civic claim clam clay cliff
    cloak clock cloud clover coach cobra cocoa comet coral cotton couch crane crate crisp crown crumb cubic curve
    cycle daisy dance delta denim depot diary dingo disco dolphin donor dough draft dragon drama dream drift drum
    eagle early earth easel echo eclipse elbow elder ember empty energy equal ether event fable fairy falcon fancy
    feast fence fern ferry fiber field fiesta flame flask fleet flint flute focus foggy forest fossil fox frame frost
    fudge galaxy garden garlic gecko giant ginger glide globe glory gnome goose gourd grain grape gravy grid grove
    guide guitar gusto habit hammer harbor harp hazel heart hedge helmet hero hippo hobby honey hotel humble husky
    igloo image index indigo inlet iris island ivory jacket jaguar jazz jelly jewel jockey joker jolly judge juice
    jumbo jungle kayak kettle kiwi knack koala label ladder lagoon lake lamp lantern laser lava lemon level lilac
    limit linen lion lobby lotus lucky lunar lyric magic mango maple marble march mason meadow melon mercy metal
    meteor mint mirth mocha model mojo monkey moose mosaic motel mural music nachos navy nectar nest noble noodle
    north novel nugget oasis ocean olive omega onion opera orbit orchid otter outfit oven owl oxide paddle palace
    panda panel paper parade parrot pasta pearl pebble pepper piano pickle pilot pixel pizza planet plaza plum
    poem polar pony poppy portal potato prism pulse puzzle quail quartz queen quest quiet quilt quiz rabbit radar
    radio rain ranch raven razor recipe reef relay rhino ribbon ridge river robin rocket rodeo rover ruby rumba
    saddle saga salad salmon salsa sandal satin sauce scarf scout seal shadow shark shell shine shore silk siren
    sketch slate sleet snack sneeze sofa solar sonic spark spice spider spoon spruce squid stamp steam stone storm
    stove straw sugar summit sunny super swamp swift syrup table taco talon tango tank tease tempo tent thorn
    thunder tiger timber toast token topaz torch tower trail train tribe tulip tundra turtle tusk twig ultra umbra
    uncle union unit urban vapor velvet venom verse vessel violin visor vivid vocal voyage wafer wagon walnut waltz
    wander water whale wheat whisk willow window wizard wombat yacht yeti yodel yogurt zebra zesty zigzag zinc zone`.split(/\s+/),
  ),
].filter(Boolean)

export const WORD_COUNT = WORDS.length

export interface PassphraseOptions {
  words: number
  separator: string
  capitalize: boolean
  addNumber: boolean
}

export function generatePassphrase(o: PassphraseOptions): string {
  const parts = Array.from({ length: o.words }, () => {
    const w = WORDS[randomInt(WORDS.length)]
    return o.capitalize ? w[0].toUpperCase() + w.slice(1) : w
  })
  if (o.addNumber) parts.push(String(randomInt(100)))
  return parts.join(o.separator)
}

export function passphraseEntropy(o: PassphraseOptions): number {
  return o.words * Math.log2(WORDS.length) + (o.addNumber ? Math.log2(100) : 0)
}

export type Strength = 0 | 1 | 2 | 3 | 4

/** Mức độ mạnh theo số bit entropy. */
export function strengthOf(bits: number): Strength {
  if (bits < 40) return 0
  if (bits < 60) return 1
  if (bits < 80) return 2
  if (bits < 110) return 3
  return 4
}

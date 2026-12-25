<div align="center">

<img src="public/favicon.svg" width="72" alt="" />

# Internet Stuff

**208 everyday tools in one web app — and almost all of them never leave your browser.**

Compress a PDF, cut a video into a GIF, diff two JSON files, remove an image background,
check an SSL certificate, run a Python script. No uploads, no accounts, no ads.

![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![MUI 9](https://img.shields.io/badge/MUI-9-007fff?logo=mui&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-9135ff?logo=vite&logoColor=white)
![TypeScript 7](https://img.shields.io/badge/TypeScript-7-3178c6?logo=typescript&logoColor=white)
![WebAssembly](https://img.shields.io/badge/WebAssembly-Ghostscript%20·%20FFmpeg%20·%20ONNX-654ff0?logo=webassembly&logoColor=white)

![Home screen](docs/screenshots/home.png)

</div>

> The interface is available in 10 languages: Vietnamese, English, 简体中文, हिन्दी, Español, Français, العربية,
> Português, Русский and 日本語. Press `Ctrl`/`⌘` + `K` (or `/`) anywhere to search for a tool.

## Why

Most "free online tools" sites upload your file to a server you know nothing about. Here the heavy
lifting is done by WebAssembly builds of the real engines — **Ghostscript**, **FFmpeg**, an **ONNX**
segmentation model — running inside a Web Worker on your own machine. Your contract, your photos and
your JWTs stay where they are.

## What's inside

How to use each tool, with its options and limits (in Vietnamese): [docs/tools](docs/tools/README.md).

| | Tools |
|---|---|
| 📄 **PDF** (22) | Compress · Merge · Split · Rotate · Extract pages · Watermark · **Edit / fill forms** · **Sign** · **Page numbers** · **Protect** · **Unlock** · PDF → Word · **PDF → Excel** · PDF → JPG/PNG · Images → PDF · **Organize pages** · **OCR PDF** · Crop · Grayscale · **Redact** · Metadata editor · Compare PDFs |
| 🖼️ **Images** (19) | Convert format · Resize / Crop · Rotate / Flip · Compress · **AI upscale 2×/4×** · HEIC → JPG · Image → text (OCR) · Remove background · Image → Base64 · Base64 → image · SVG optimizer · ICO generator · **Remove EXIF / GPS** · Watermark · Blur / pixelate regions · Collage · **ID photo 3×4 / 4×6** · Screenshot beautifier · Favicon pack |
| 🎬 **Audio & video** (13) | **Compress video** · Audio converter · Video → GIF · Extract audio · Trim · Change resolution · Thumbnails · **Screen recorder** · Voice recorder · Merge videos · Speed / rotate / mute · Burn subtitles · SRT ↔ VTT ↔ ASS & sync |
| 🔁 **File conversion** (7) | DOCX ↔ PDF · EPUB ↔ PDF · CSV ↔ XLSX · JSON ↔ YAML · XML ↔ JSON · TXT ↔ Markdown · HTML → Markdown |
| 🧩 **JSON** (6) | Formatter · Validator · Minifier · JSON → TypeScript · Diff · CSV viewer |
| 🔐 **Encode / decode** (15) | Base64 · URL · HTML entities · JWT decoder · Unicode · Hex & number bases · Password generator · Hash (MD5 / SHA) · UUID generator · HMAC · Bcrypt · **TOTP / 2FA** · RSA / SSH / ECDSA keys · JWT signer · ULID / NanoID |
| 💻 **Code** (24) | **Online IDE — 19 languages: Python, JS, TS, C, C++, Lua, Ruby, PHP, SQL locally; Java, Go, Rust, C#, Bash, Perl, Haskell, R, Scala, Pascal via Wandbox** · Code formatter · XML / HTML / CSS / JS / YAML formatters · Minifier · Syntax validator · XML / YAML / HTML viewer · Escape / unescape · cURL formatter · String utilities · Regex tester · Data → class (19 languages) · JSON → Java / C# / Python / Go / Kotlin / Swift / JSON Schema · SCSS / Sass / LESS → CSS · SQL formatter |
| ✍️ **Text** (17) | Word counter · Character counter · Case converter · Remove duplicate lines · Sort lines · Find & replace (regex) · Text diff · **Text to speech** · **Speech to text** · **Lorem ipsum** · **Fancy text** · Markdown editor · **Vietnamese font fixer (TCVN3 / VNI / VIQR)** · Remove diacritics & slug · Extract emails / links / phones · Join lines · Reading time |
| ⌨️ **Typing** (1) | Typing speed test — random words, no repeats, 9 languages |
| 🕒 **Date & time** (11) | **Countdown to a date (shareable link)** · Unix timestamp · Timezone converter · Date calculator · Age calculator · **Countdown timer** · **Stopwatch** · **Pomodoro** · **Lunar ↔ solar calendar** · Working days (VN holidays) · ISO week number |
| 🧮 **Math** (5) | **GPA / grade average** · Percentage · Unit converter · Scientific calculator · Average & statistics |
| 💰 **Finance & health** (13) | **Split group expenses** · **Unit price comparison** · **Fuel cost** · **Selling price & profit** · Vietnam salary gross ↔ net (2026 PIT rules) · Loan / installment · Compound interest · BMI & calorie needs · Discount & VAT · Tip & split bill · **Number → Vietnamese words** · EVN electricity bill · Water bill (Hà Nội / TP.HCM) |
| 🎲 **Random** (6) | Wheel spinner · Name picker / team generator · Random numbers · Coin flip & dice · **Capybara race** · Mock data generator |
| 🎨 **Color** (6) | Picker · HEX ↔ RGB ↔ HSL · Gradient generator · WCAG contrast checker · Palette from image · box-shadow / border-radius |
| 🔳 **QR & barcode** (4) | QR generator · QR reader (image or camera) · Barcode generator · **VietQR bank-transfer QR** |
| 📍 **Location** (3) | Distance calculator · Coordinate converter (DMS / UTM / geohash / Plus Code) · Map viewer |
| 🌐 **Web & network** (19) | **Internet speed test** · DNS lookup · WHOIS · SSL checker · HTTP headers · IP lookup · DNS propagation · URL parser · Redirect checker · CIDR calculator · Cron generator · **SPF / DKIM / DMARC check** · Email header analyzer · Link preview (Open Graph) · robots.txt generator & tester · User-Agent parser · chmod · HTTP status codes · MIME types |
| 🎛️ **Device tests** (8) | Microphone test · Webcam test · Keyboard tester · Screen / dead pixel · Mouse · Speakers L/R · Gamepad · Browser & device info |

<table>
<tr>
<td><img src="docs/screenshots/gradient.png" alt="Gradient generator" /></td>
<td><img src="docs/screenshots/cron.png" alt="Cron expression generator" /></td>
</tr>
<tr>
<td><img src="docs/screenshots/qr.png" alt="QR generator" /></td>
<td><img src="docs/screenshots/calculator.png" alt="Scientific calculator" /></td>
</tr>
</table>

## Quick start

```bash
git clone https://github.com/Nhannguyenus24/internet-stuff.git
cd internet-stuff
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run build      # type-check + production build into dist/
npm run preview    # serve the build (network tools included)
npm run lint       # oxlint
```

Needs a recent Node (developed on Node 26) and a modern browser.

## Deploy, search indexing and analytics

`npm run build` produces a fully static site in `dist/`:

- every tool has a real URL per language — `/en/json/format`, `/vi/json/format`, … — and so does every group
  (`/en/tools/pdf`, `/vi/tools/images`, …); `scripts/prerender.mjs` writes one HTML file for each (2,280 pages)
  with its own title, description, canonical URL, `hreflang` alternates, Open Graph tags, JSON-LD and crawlable
  links to the other tools;
- each page gets a 1200×630 share image (`og:image`) drawn by `scripts/og-image.mjs` with resvg — Vietnamese,
  English, Spanish, French, Portuguese and Russian get their own; the other languages reuse the English one;
- `sitemap.xml` is an index of one sitemap per language; `<lastmod>` is the last commit date of each tool's page
  file, so it only moves when the tool really changes. `robots.txt` is generated alongside;
- `/` redirects to the visitor's browser language (falling back to English);
- files over Cloudflare's 25 MiB limit (the FFmpeg WASM core) are split into parts by `scripts/split-assets.mjs`
  and joined again in the browser.

**Cloudflare Pages via GitHub Actions** — every push to `main` runs `.github/workflows/deploy.yml`:
it works out the next version from the latest `vX.Y.Z` git tag, builds with it, uploads `dist/` to the
production branch of the `internet-stuff` Pages project, then pushes the new tag. Pushes that only touch
Markdown, `docs/` or `.claude/` don't deploy; add `[skip ci]` to a commit message to skip one on purpose.
You can also run it by hand from the Actions tab (Deploy → Run workflow) and pick the level.

The bump level comes from the commit **subject lines** since the last tag (highest wins); the body can mention
the markers freely, except a line starting with `BREAKING CHANGE:`, which means major:

| Commit message contains | Level | Example |
|---|---|---|
| `[major]` or a `type!:` prefix (or a `BREAKING CHANGE:` footer line) | major — redesign, new URL structure, breaking saved links | 1.4.2 → 2.0.0 |
| `[minor]`, or starts with `feat:` / `feat(scope):` | minor — adding, removing or changing a feature | 1.4.2 → 1.5.0 |
| anything else (`[patch]` to be explicit) | patch — fixes, wording, styling | 1.4.2 → 1.4.3 |

Git tags are the single source of truth for the version (`scripts/version.mjs`); `package.json`'s `version`
is no longer bumped. The version and a copyright line are shown, faded, at the bottom right of every page
(hover for the build time); local builds show the latest tag.

One-time setup in the repo's **Settings → Secrets and variables → Actions**:

| Name | Kind | Purpose |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | secret | API token with the *Cloudflare Pages — Edit* and *D1 — Edit* permissions (D1 for the feedback database binding) |
| `CLOUDFLARE_ACCOUNT_ID` | variable | Cloudflare account ID (shown by `npx wrangler whoami`) |
| `SITE_URL` | variable | Public origin, e.g. `https://internet-stuff.pages.dev`. Used for canonical URLs and the sitemap. |
| `VITE_GA_ID` | variable | Google Analytics 4 measurement ID (`G-…`). Leave empty and no Google code is loaded. |
| `GOOGLE_SITE_VERIFICATION` | variable | Google Search Console verification code (optional). |
| `VITE_TURNSTILE_SITE_KEY` | variable | Cloudflare Turnstile site key for the feedback dialog (optional; pair it with the Pages secret `TURNSTILE_SECRET`). |

For local builds put the last three in `.env.local` (see `.env.example`). If the pipeline can't run,
`npm run deploy` (optionally `-- --minor` etc., `--dry-run` to only build) deploys from your machine with the
same version logic and tags locally — then `git push origin vX.Y.Z`.

With Claude Code, ask it to release/deploy (or type `/release`): the project skill in
`.claude/skills/release/` writes the commit with the right level marker, pushes to `main` and watches the pipeline.

After the first deploy, add the site in [Google Search Console](https://search.google.com/search-console) and
submit `https://<your-site>/sitemap.xml` so the pages get indexed.

### Feedback

The "Góp ý" dialog posts to a Cloudflare Pages Function, [`functions/api/feedback.ts`](functions/api/feedback.ts), which
validates the input and stores it in the D1 database `internet-stuff-feedback` (binding `DB` in `wrangler.toml`,
schema in [`migrations/`](migrations/)). It runs on Cloudflare's free tier: JSON only, same-origin only, ≤ 8 KB, a
honeypot field, at most 5 posts per hour per IP and 2,000 per day site-wide. No email or other contact details are
asked for. The corner prompt shows only on tool pages, after 45 s on the page, at most once a week, and not for 30
days after you've sent feedback (`src/lib/feedback.ts`). To also require
[Turnstile](https://developers.cloudflare.com/turnstile/), create a widget, set the Actions variable
`VITE_TURNSTILE_SITE_KEY` and the Pages secret `TURNSTILE_SECRET`.

- New database from scratch: `npx wrangler d1 create internet-stuff-feedback`, put the id in `wrangler.toml`, then
  `npx wrangler d1 migrations apply internet-stuff-feedback --remote`.
- Try it locally: `npm run build && npx wrangler d1 migrations apply internet-stuff-feedback --local && npx wrangler pages dev dist`
  (`npm run dev` has no `/api/feedback`).
- Read it: ask Claude Code to read the feedback — the project skill in `.claude/skills/read-feedback/` queries D1,
  groups it by tool and can mark items read / done / spam.

The three tools that need the local network API (SSL checker, header checker, redirect checker) show a notice on
a static host; everything else works.

### MCP server (for AI assistants)

`https://<your-site>/mcp` is a public [Model Context Protocol](https://modelcontextprotocol.io) server
([`functions/mcp.ts`](functions/mcp.ts), Streamable HTTP, stateless, no login), so Claude, ChatGPT, Cursor and other
MCP clients can use the site's tools. In Claude: *Settings → Connectors → Add custom connector* and paste the URL; in
Claude Code: `claude mcp add --transport http internet-stuff https://<your-site>/mcp`.

| Tool | Does |
|---|---|
| `find_tools` | Searches the tool catalogue (`dist/tools.json`, written by `scripts/prerender.mjs`) and returns links — for files (PDF, images, video…) the assistant sends the user to the browser tool, so the file never leaves their machine |
| `vn_salary` · `loan_schedule` | Vietnam gross ↔ net salary (2026 rules) · loan repayment plan |
| `lunar_calendar` · `number_to_words` | Vietnamese lunar ↔ solar with can-chi · number → Vietnamese / English words |
| `vietqr` · `vietnamese_text` | VietQR transfer payload · TCVN3 / VNI / VIQR → Unicode, remove diacritics, slug |
| `hash` · `generate_ids` · `dns_lookup` | MD5 / SHA / HMAC · UUID v4 / v7, ULID, NanoID · DNS records via Cloudflare DoH |

They reuse the pure logic in `src/tools` (only files that don't import React or `i18n`). Nothing there fetches an
address the caller chooses (no SSRF) or writes to D1. Try it locally with `npm run build && npx wrangler pages dev dist`
and POST JSON-RPC to `http://localhost:8788/mcp`, or point `npx @modelcontextprotocol/inspector` at it.

## Privacy: what stays local, what doesn't

Every page says at the top whether it works locally (🔒) or talks to the outside world (🌐).

**Stays on your machine** — everything in PDF, images, audio/video, file conversion, JSON, encoding,
text, date, math, color, QR and the coordinate maths. Files are read with the File API and processed
in memory.

**Goes online, because it has to:**

| Tool | Who sees what |
|---|---|
| Remove background | Downloads the model from IMG.LY's CDN on first use. The image itself stays local. |
| Map viewer | The coordinates go to OpenStreetMap to draw the map — only after you press the button. |
| DNS lookup / propagation | The domain goes to public DNS-over-HTTPS resolvers (Cloudflare, Google, AliDNS…). |
| WHOIS | The domain goes to IANA and the TLD's RDAP / WHOIS server. |
| IP lookup | The IP goes to ipwho.is and Cloudflare DoH. |
| Internet speed test | Downloads/uploads test data to Cloudflare's speed servers (`speed.cloudflare.com`) — up to ~300 MB down / 120 MB up per run. |
| Online IDE — Python, Ruby, PHP | The first run downloads the runtime from jsDelivr (Pyodide ~10 MB plus any package you import; ruby.wasm ~10 MB; php-wasm ~5 MB). Your code and input stay in the browser. JS, TS, Lua, SQL and basic C/C++ need no download. |
| Online IDE — Java, Go, Rust, C#, Bash, Perl, Haskell, R, Scala, Pascal, and C/C++ in *GCC* mode | Your code and input are sent to the free community compiler [wandbox.org](https://wandbox.org) when you press Run (the page warns before that). It can be slow (Rust/Go ≈ 10–60 s) or busy. |
| Speech to text | Chrome and Edge send your microphone audio to Google's / Microsoft's speech service. |
| SSL / headers / redirects | Your machine connects straight to the target site. |
| Feedback ("Góp ý" link, or the small prompt that now and then appears in the bottom-right corner) | Only when you press *Send*: your message, the rating, tool, page path, UI language, app version and browser user agent go to this site's own Cloudflare D1 database. Your IP is only kept as a salted per-day hash, for rate limiting. Nothing from the tool you're using is attached. |

**Usage statistics.** When the build has `VITE_GA_ID`, Google Analytics gets page views and four events: `tool_start`,
`tool_result` (copy / download / share), `tool_next` and `tool_handoff`. They carry only tool ids or paths and the action —
never your input, results or file names — and URLs are sent without their query string (except `utm_*` / `gclid`)
(`src/lib/analytics.ts`).

### The local network API

A browser can't open a TLS socket, read another site's headers or follow redirects hop by hop, so
SSL checker, HTTP headers, redirect checker (and the WHOIS / DNS fallbacks) use a tiny API that ships
as a Vite plugin in [`server/net-api.ts`](server/net-api.ts). It exists under `npm run dev` and
`npm run preview`; on plain static hosting those pages say so instead of failing.

Because that API makes requests on your behalf, it is locked down: loopback callers only,
same-origin + custom-header checks so other websites can't use it, `http`/`https` on standard ports,
DNS resolved first and private / loopback / link-local / metadata ranges refused (re-checked on every
redirect hop), timeouts, hop and concurrency limits. It is meant for your own machine — **don't expose
it to the internet.**

## Under the hood

| Job | Engine |
|---|---|
| PDF compression | Ghostscript → WASM ([`@okathira/ghostpdl-wasm`](https://github.com/okathira/ghostpdl-wasm)) in a Web Worker |
| PDF editing / reading | `pdf-lib`, `pdfjs-dist` |
| Audio & video | `ffmpeg.wasm` (single-thread core, served from the app, no CDN) |
| Background removal | `@imgly/background-removal` on `onnxruntime-web` |
| Documents | `mammoth`, `docx`, `fflate`, `exceljs`, `yaml`, `fast-xml-parser`, `marked` |
| Online IDE | CodeMirror 6 editor · Pyodide (CPython) · ruby.wasm (CRuby) · php-wasm · wasmoon (Lua 5.4) · sql.js (SQLite) · `sucrase` for TypeScript · `JSCPP` C/C++ interpreter — each in its own Web Worker, killable, 15 s limit · [Wandbox](https://github.com/melpon/wandbox) API for compiled languages |
| QR / barcodes | `qrcode`, `jsqr`, `jsbarcode`, native `BarcodeDetector` when available |
| Everything else | Hand-written: JSON parser with line/column errors, JSON→TS generator, CSV parser, expression parser (no `eval`), Vincenty / UTM, WCAG contrast, CIDR maths with BigInt… |

Every tool is lazy-loaded, so the first paint stays small; the big WASM files (Ghostscript ≈ 15 MB,
FFmpeg ≈ 32 MB, ONNX runtime ≈ 24 MB) are only fetched the first time you actually use that tool.

## Contributing

Pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). CI checks types, lint, translations, unit tests and the
build, then opens every tool in Chrome. Only the repo owner can merge into `main`.

## Add your own tool

```
src/
├─ components/        ToolHeader, CodeField, CopyButton, FileDropzone
├─ layout/            app shell (sidebar, dark mode)
├─ pages/Home.tsx     searchable catalogue
└─ tools/
   ├─ types.ts        ToolDef + category order
   ├─ registry.tsx    collects every group
   └─ <group>/
      ├─ index.tsx    the group's tool list
      └─ *Page.tsx    one page per tool
```

1. Write `src/tools/<group>/MyToolPage.tsx` with a default-exported component.
2. Add an entry to that group's `index.tsx`:

```tsx
{
  id: 'my-tool',
  path: '/text/my-tool',
  name: 'My tool',
  description: 'One line for the home card.',
  category: 'Văn bản',
  icon: <BuildIcon />,
  keywords: ['extra', 'search', 'terms'],
  // online: true,   // if it sends the user's input to an outside service
  component: lazy(() => import('./MyToolPage.tsx')),
}
```

The sidebar, home page, search and routing pick it up automatically. Describe it in `docs/tools/<group>.md` too.

## Holiday decorations

Around holidays the site dresses up by itself: a garland under the top bar, a motif on the logo and, on the home page, a
greeting with softly falling motifs. Dates (including lunar ones: Tết, Hùng Kings, Mid-Autumn) are in
`src/holiday/holidays.ts`, the SVG motifs in `src/holiday/motifs.ts`. Vietnamese public days show only in the Vietnamese UI.
Visitors can switch it off in the footer; "reduce motion" stops the falling. Preview any of them with `?decor=<id>`,
e.g. `/vi/?decor=tet`.

## Honest limitations

- **PDF → Word / EPUB** extracts text (headings, paragraphs, bold/italic). No images, no tables, no OCR for scanned PDFs.
- **DOCX / EPUB → PDF** goes through the browser's "Save as PDF" dialog; original fonts and complex layout aren't preserved.
- **Audio & video** run on single-threaded WASM: fine for clips, slow for long videos, and files of several hundred MB can exhaust browser memory.
- **AVIF output** depends on the browser's encoder (Chrome doesn't have one); HEIC input only works where the browser can decode it.
- **WHOIS** only works for TLDs that publish RDAP or a WHOIS server (`.vn` does not).
- **Encrypted PDFs**: use *Unlock PDF* (you need the password — nothing is cracked). Protect/Unlock re-write the file with Ghostscript, so fillable form fields may be flattened.
- **Edit / Sign PDF** writes Vietnamese and other non-Latin text as an image, so it isn't searchable. Signatures are images, not certificate-based digital signatures.
- **PDF → Excel** rebuilds tables from text positions; scanned PDFs need OCR first.
- **Compress video** target-size mode is single-pass and can overshoot slightly on very short clips.
- **Text to speech** can't save an audio file (the browser API doesn't allow it).
- **Online IDE — C/C++ on device** is an interpreter (JSCPP), not a real compiler: only part of the standard library (`iostream`, `cstdio`, `cmath`, `cstring`, `cctype`, `cstdlib`, `ctime`, `iomanip`) — no `std::string`, `vector` or templates. Switch to *GCC (online)* for the full language.
- **Online IDE — compiled languages** (Java, Go, Rust, C#…) depend on wandbox.org, a free community service with rate limits; there is no offline fallback. Programs can't read files from disk or reach the network, and input comes from the *Input* tab rather than a live prompt.

## Licensing notes

The app code is licensed under the [GNU AGPL v3 or later](LICENSE): if you run a modified version as a public site, you must
offer its source to visitors. Some engines it loads are copyleft too:
Ghostscript and `@imgly/background-removal` are **AGPL-3.0**, and `@ffmpeg/core` is **GPL**.
Runtimes the online IDE loads from jsDelivr: Pyodide is **MPL-2.0**, php-wasm is **Apache-2.0 / GPL-2.0** (PHP itself under the PHP License), ruby.wasm is **MIT** (Ruby under the Ruby License / BSD-2).
The bundled Real-ESRGAN model (`realesr-general-x4v3`) used by AI upscale is **BSD-3-Clause**.
If you deploy a public build that ships them, those licences apply to what you distribute.

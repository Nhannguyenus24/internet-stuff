import type { Plugin } from 'prettier'
import { t } from '../../i18n/index.ts'

type Loader = () => Promise<unknown>

const babel: Loader = () => import('prettier/plugins/babel')
const estree: Loader = () => import('prettier/plugins/estree')
const typescript: Loader = () => import('prettier/plugins/typescript')
const flow: Loader = () => import('prettier/plugins/flow')
const postcss: Loader = () => import('prettier/plugins/postcss')
const html: Loader = () => import('prettier/plugins/html')
const angular: Loader = () => import('prettier/plugins/angular')
const graphql: Loader = () => import('prettier/plugins/graphql')
const markdown: Loader = () => import('prettier/plugins/markdown')
const yaml: Loader = () => import('prettier/plugins/yaml')
const glimmer: Loader = () => import('prettier/plugins/glimmer')
const xml: Loader = () => import('@prettier/plugin-xml')
const php: Loader = () => import('@prettier/plugin-php/standalone')
const java: Loader = () => import('prettier-plugin-java')

export interface FormatLanguage {
  id: string
  label: string
  group: string
  parser: string
  plugins: Loader[]
  /** Hiện tuỳ chọn nháy đơn / chấm phẩy */
  jsLike?: boolean
  /**
   * Ngôn ngữ đánh dấu: khoảng trắng giữa các thẻ có thể có nghĩa. `strict` = giữ đúng hiển thị (kết quả kém gọn),
   * `loose` = xuống dòng thoải mái. `defaultStrict` là lựa chọn ban đầu.
   */
  whitespace?: { option: string; strict: string; loose: string; defaultStrict: boolean }
  /** Tuỳ chọn Prettier cố định cho ngôn ngữ này */
  extra?: Record<string, unknown>
  ext: string
  sample: string
}

const JS = [babel, estree]
const HTML_WS = { option: 'htmlWhitespaceSensitivity', strict: 'css', loose: 'ignore', defaultStrict: true }
const XML_WS = { option: 'xmlWhitespaceSensitivity', strict: 'strict', loose: 'ignore', defaultStrict: false }
const EMBED = [html, babel, estree, postcss]

const SOAP_SAMPLE = `<?xml version="1.0"?><soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope" xmlns:m="https://example.com/stock"><soap:Header><m:Auth soap:mustUnderstand="1">token</m:Auth></soap:Header><soap:Body><m:GetPrice><m:Item>Táo</m:Item></m:GetPrice></soap:Body></soap:Envelope>`

const WSDL_SAMPLE = `<?xml version="1.0"?><definitions name="Hello" targetNamespace="http://example.com/hello.wsdl" xmlns="http://schemas.xmlsoap.org/wsdl/" xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/" xmlns:tns="http://example.com/hello.wsdl" xmlns:xsd="http://www.w3.org/2001/XMLSchema"><message name="SayHelloRequest"><part name="firstName" type="xsd:string"/></message><message name="SayHelloResponse"><part name="greeting" type="xsd:string"/></message><portType name="Hello_PortType"><operation name="sayHello"><input message="tns:SayHelloRequest"/><output message="tns:SayHelloResponse"/></operation></portType></definitions>`

export const LANGUAGES: FormatLanguage[] = [
  {
    id: 'javascript',
    label: 'JavaScript',
    group: 'Script',
    parser: 'babel',
    plugins: JS,
    jsLike: true,
    ext: 'js',
    sample: `const chao=(ten)=>{if(!ten){return "Xin chào"}\nreturn \`Xin chào, \${ten}!\`}\nexport default async function main(){const ds=[1,2,3].map(x=>x*2).filter(Boolean);console.log(chao("Lan"),ds)}`,
  },
  {
    id: 'jsx',
    label: 'JSX (React)',
    group: 'Script',
    parser: 'babel',
    plugins: JS,
    jsLike: true,
    ext: 'jsx',
    sample: `export function Nut({nhan,onClick}){return <button className="nut" onClick={()=>onClick(nhan)} disabled={!nhan}>{nhan??"Bấm"}</button>}`,
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    group: 'Script',
    parser: 'typescript',
    plugins: [typescript, estree],
    jsLike: true,
    ext: 'ts',
    sample: `interface NguoiDung{id:number;ten:string;email?:string}\nexport function tim<T extends {id:number}>(ds:T[],id:number):T|undefined{return ds.find(x=>x.id===id)}\nconst a:NguoiDung={id:1,ten:"Hoà"}`,
  },
  {
    id: 'tsx',
    label: 'TSX',
    group: 'Script',
    parser: 'typescript',
    plugins: [typescript, estree],
    jsLike: true,
    ext: 'tsx',
    sample: `type Props={ten:string;tuoi?:number}\nexport const The=({ten,tuoi=18}:Props)=><div className="the"><b>{ten}</b>{tuoi>17&&<span> ({tuoi})</span>}</div>`,
  },
  {
    id: 'flow',
    label: 'Flow',
    group: 'Script',
    parser: 'flow',
    plugins: [flow, estree],
    jsLike: true,
    ext: 'js',
    sample: `// @flow\ntype Diem={|x:number,y:number|};\nfunction cong(a:Diem,b:Diem):Diem{return {x:a.x+b.x,y:a.y+b.y}}\nexport type {Diem}`,
  },
  {
    id: 'babel-flow',
    label: 'Babel (JS + Flow)',
    group: 'Script',
    parser: 'babel-flow',
    plugins: JS,
    jsLike: true,
    ext: 'js',
    sample: `function tong(ds:Array<number>):number{return ds.reduce((a,b)=>a+b,0)}\nconst kq=tong([1,2,3])??0`,
  },
  {
    id: 'html',
    whitespace: HTML_WS,
    label: 'HTML',
    group: 'Web',
    parser: 'html',
    plugins: EMBED,
    ext: 'html',
    sample: `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Trang mẫu</title><style>body{margin:0;font-family:sans-serif}</style></head><body><h1>Xin chào</h1><ul><li>Một</li><li>Hai</li></ul><script>document.title+=" ✓"</script></body></html>`,
  },
  {
    id: 'vue',
    whitespace: HTML_WS,
    label: 'Vue',
    group: 'Web',
    parser: 'vue',
    plugins: [...EMBED, typescript],
    jsLike: true,
    ext: 'vue',
    sample: `<template><div class="dem"><button @click="so++">Đã bấm {{so}} lần</button></div></template>\n<script setup lang="ts">import {ref} from 'vue'\nconst so=ref(0)</script>\n<style scoped>.dem{padding:8px}</style>`,
  },
  {
    id: 'angular',
    whitespace: HTML_WS,
    label: 'Angular (template)',
    group: 'Web',
    parser: 'angular',
    plugins: [...EMBED, angular],
    ext: 'html',
    sample: `<div *ngIf="nguoiDung as nd;else trong"><h2>{{nd.ten|uppercase}}</h2><button (click)="luu(nd)" [disabled]="!hopLe">Lưu</button></div><ng-template #trong><p>Chưa có dữ liệu</p></ng-template>`,
  },
  {
    id: 'lwc',
    whitespace: { ...HTML_WS, defaultStrict: false },
    label: 'LWC (template)',
    group: 'Web',
    parser: 'lwc',
    plugins: EMBED,
    ext: 'html',
    sample: `<template><lightning-card title="Xin chào"><p class="slds-p-horizontal_small">{loiChao}</p><template if:true={hienNut}><lightning-button label="Bấm" onclick={xuLy}></lightning-button></template></lightning-card></template>`,
  },
  {
    id: 'glimmer',
    label: 'Handlebars / Glimmer',
    group: 'Web',
    parser: 'glimmer',
    plugins: [glimmer],
    ext: 'hbs',
    sample: `<div class="the {{if this.chon "chon"}}">\n{{#each @ds as |muc|}}\n<Muc @ten={{muc.ten}} {{on "click" (fn this.mo muc)}}/>\n{{else}}\n<p>Trống</p>\n{{/each}}\n</div>`,
  },
  {
    id: 'css',
    label: 'CSS',
    group: 'Web',
    parser: 'css',
    plugins: [postcss],
    ext: 'css',
    sample: `:root{--mau:#1b5fa8}body{margin:0;font:16px/1.5 system-ui}.nut{color:#fff;background:var(--mau);padding:8px 16px}.nut:hover,.nut:focus{opacity:.9}@media (max-width:600px){.nut{width:100%}}`,
  },
  {
    id: 'scss',
    label: 'SCSS',
    group: 'Web',
    parser: 'scss',
    plugins: [postcss],
    ext: 'scss',
    sample: `$mau:#1b5fa8;@mixin bo($r:8px){border-radius:$r}.the{@include bo;color:$mau;&:hover{color:darken($mau,10%)}.tieu-de{font-weight:700}}`,
  },
  {
    id: 'less',
    label: 'LESS',
    group: 'Web',
    parser: 'less',
    plugins: [postcss],
    ext: 'less',
    sample: `@mau:#1b5fa8;.bo(@r:8px){border-radius:@r}.the{.bo();color:@mau;&:hover{color:darken(@mau,10%)}.tieu-de{font-weight:700}}`,
  },
  {
    id: 'json',
    label: 'JSON',
    group: t('Dữ liệu'),
    parser: 'json',
    plugins: JS,
    ext: 'json',
    sample: `{"ten":"Nguyễn Văn A","tuoi":30,"so_thich":["đọc sách","chạy bộ"],"dia_chi":{"tp":"Hà Nội","ma":100000},"hoat_dong":true}`,
  },
  {
    id: 'json5',
    label: 'JSON5',
    group: t('Dữ liệu'),
    parser: 'json5',
    plugins: JS,
    ext: 'json5',
    sample: `{ten:'Trà',// chú thích\n gia:25000,tags:['nóng','đá',],hex:0xFF,}`,
  },
  {
    id: 'yaml',
    label: 'YAML',
    group: t('Dữ liệu'),
    parser: 'yaml',
    plugins: [yaml],
    ext: 'yaml',
    sample: `ten:   ung-dung\nphien_ban: "1.0"\ndich_vu:\n    - ten: web\n      cong:   [80,443]\n    - {ten: db,  cong: [5432]}\n`,
  },
  {
    id: 'xml',
    whitespace: XML_WS,
    label: 'XML',
    group: t('Dữ liệu'),
    parser: 'xml',
    plugins: [xml],
    ext: 'xml',
    sample: `<?xml version="1.0" encoding="UTF-8"?><thu-vien><sach id="1" nam="2020"><ten>Dế Mèn phiêu lưu ký</ten><tac-gia>Tô Hoài</tac-gia></sach><sach id="2"><ten>Số đỏ</ten><!-- chưa có năm --></sach></thu-vien>`,
  },
  {
    id: 'soap',
    whitespace: XML_WS,
    label: 'SOAP (XML)',
    group: t('Dữ liệu'),
    parser: 'xml',
    plugins: [xml],
    ext: 'xml',
    sample: SOAP_SAMPLE,
  },
  {
    id: 'wsdl',
    whitespace: XML_WS,
    label: 'WSDL (XML)',
    group: t('Dữ liệu'),
    parser: 'xml',
    plugins: [xml],
    ext: 'wsdl',
    sample: WSDL_SAMPLE,
  },
  {
    id: 'graphql',
    label: 'GraphQL',
    group: t('Dữ liệu'),
    parser: 'graphql',
    plugins: [graphql],
    ext: 'graphql',
    sample: `query LayNguoiDung($id:ID!,$n:Int=10){nguoiDung(id:$id){id ten baiViet(first:$n){tieuDe ...on BaiViet{luotXem}}}}\ntype NguoiDung{id:ID! ten:String baiViet(first:Int):[BaiViet!]!}`,
  },
  {
    id: 'markdown',
    label: 'Markdown',
    group: t('Văn bản'),
    parser: 'markdown',
    plugins: [markdown, ...EMBED, yaml],
    ext: 'md',
    sample: `Tiêu đề\n===\n\n* mục một\n* mục   hai\n\n| Cột A | B |\n|--|--|\n| 1 | hai |\n\n\`\`\`js\nconst a={b:1}\n\`\`\`\n`,
  },
  {
    id: 'mdx',
    label: 'MDX',
    group: t('Văn bản'),
    parser: 'mdx',
    plugins: [markdown, ...EMBED, yaml],
    ext: 'mdx',
    sample: `import {Bieu} from './bieu'\n\n# Báo cáo\n\n<Bieu   du-lieu={[1,2,3]}  mau="xanh" />\n\n* một\n* hai\n`,
  },
  {
    id: 'php',
    // 'auto' sẽ đi tìm composer.json bằng fs/process — không có trong trình duyệt
    extra: { phpVersion: '8.5' },
    label: 'PHP',
    group: t('Ngôn ngữ khác'),
    parser: 'php',
    plugins: [php],
    ext: 'php',
    sample: `<?php\nnamespace App;class NguoiDung{public function __construct(private string $ten,private int $tuoi=18){}\npublic function chao():string{if($this->tuoi<18){return "Chào em {$this->ten}";}return "Chào {$this->ten}";}}\n$a=array_map(fn($x)=>$x*2,[1,2,3]);`,
  },
  {
    id: 'java',
    label: 'Java',
    group: t('Ngôn ngữ khác'),
    parser: 'java',
    plugins: [java],
    ext: 'java',
    sample: `package vn.vidu;import java.util.*;public class Chao{private final String ten;public Chao(String ten){this.ten=ten;}public String noi(){if(ten==null||ten.isEmpty()){return "Xin chào";}return "Xin chào, "+ten;}public static void main(String[] a){List<Integer> ds=Arrays.asList(1,2,3);for(int x:ds){System.out.println(new Chao("Lan").noi()+x);}}}`,
  },
]

export const LANGUAGE_BY_ID = new Map(LANGUAGES.map((l) => [l.id, l]))

export interface FormatOptions {
  tabWidth: number
  useTabs: boolean
  printWidth: number
  singleQuote: boolean
  semi: boolean
  /** Chỉ dùng khi ngôn ngữ có `whitespace` */
  keepWhitespace: boolean
}

export interface FormatError {
  message: string
  line?: number
  column?: number
  /** Đoạn mã quanh chỗ lỗi do Prettier dựng sẵn */
  frame?: string
}

const pluginCache = new Map<Loader, Promise<Plugin>>()

function loadPlugin(loader: Loader): Promise<Plugin> {
  let p = pluginCache.get(loader)
  if (!p) {
    p = loader().then((m) => {
      const mod = m as { default?: Plugin } & Plugin
      // Bản ESM của Prettier có cả named export lẫn default; bản UMD/CJS chỉ có default
      return mod.default && (mod.default.parsers || mod.default.printers || mod.default.languages) ? mod.default : mod
    })
    p.catch(() => pluginCache.delete(loader))
    pluginCache.set(loader, p)
  }
  return p
}

// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*m/g

export function toFormatError(e: unknown): FormatError {
  const err = e as { message?: string; loc?: { start?: { line?: number; column?: number } }; codeFrame?: string }
  const raw = String(err?.message ?? e).replace(ANSI, '')
  const [first, ...rest] = raw.split('\n')
  let line = err?.loc?.start?.line
  let column = err?.loc?.start?.column
  const m = /\((\d+):(\d+)\)\s*$/.exec(first)
  if (m) {
    line ??= Number(m[1])
    column ??= Number(m[2])
  }
  const frame = (err?.codeFrame ?? rest.join('\n')).replace(ANSI, '').replace(/^\n+|\s+$/g, '')
  return {
    message: first.replace(/\s*\(\d+:\d+\)\s*$/, '').trim() || t('Không định dạng được.'),
    line,
    column,
    frame: frame || undefined,
  }
}

export async function formatCode(source: string, lang: FormatLanguage, o: FormatOptions): Promise<string> {
  const [prettier, plugins] = await Promise.all([
    import('prettier/standalone'),
    Promise.all(lang.plugins.map(loadPlugin)),
  ])
  return prettier.format(source, {
    parser: lang.parser,
    plugins,
    tabWidth: o.tabWidth,
    useTabs: o.useTabs,
    printWidth: o.printWidth,
    singleQuote: o.singleQuote,
    semi: o.semi,
    ...lang.extra,
    ...(lang.whitespace
      ? { [lang.whitespace.option]: o.keepWhitespace ? lang.whitespace.strict : lang.whitespace.loose }
      : null),
  })
}

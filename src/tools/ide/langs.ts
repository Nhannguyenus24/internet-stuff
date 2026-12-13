import { t } from '../../i18n/index.ts'

export type Lang = 'js' | 'ts' | 'python' | 'c' | 'cpp'

export interface LangInfo {
  id: Lang
  label: string
  ext: string
  /** Tên file mặc định khi tạo mới */
  file: string
  mime: string
}

export const LANGS: LangInfo[] = [
  { id: 'python', label: 'Python 3', ext: 'py', file: 'main.py', mime: 'text/x-python' },
  { id: 'js', label: 'JavaScript', ext: 'js', file: 'main.js', mime: 'text/javascript' },
  { id: 'ts', label: 'TypeScript', ext: 'ts', file: 'main.ts', mime: 'text/plain' },
  { id: 'c', label: t('C (cơ bản)'), ext: 'c', file: 'main.c', mime: 'text/x-c' },
  { id: 'cpp', label: t('C++ (cơ bản)'), ext: 'cpp', file: 'main.cpp', mime: 'text/x-c++' },
]

const EXT: Record<string, Lang> = {
  py: 'python',
  js: 'js',
  mjs: 'js',
  cjs: 'js',
  ts: 'ts',
  mts: 'ts',
  c: 'c',
  h: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
}

/** Ngôn ngữ theo phần mở rộng tên file, null = không chạy được (txt, md…) */
export function langOf(name: string): Lang | null {
  const m = /\.([a-z0-9]+)$/i.exec(name)
  return m ? (EXT[m[1].toLowerCase()] ?? null) : null
}

export const infoOf = (lang: Lang) => LANGS.find((l) => l.id === lang)!

export interface Example {
  id: string
  title: string
  stdin?: string
  code: string
}

export const EXAMPLES: Record<Lang, Example[]> = {
  python: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `name = "Internet Stuff"
print(f"Xin chào từ {name}!")
for i in range(1, 6):
    print(i, "*", i, "=", i * i)
`,
    },
    {
      id: 'input',
      title: t('Đọc dữ liệu vào (stdin)'),
      stdin: '5\n3 8 1 9 4',
      code: `n = int(input())
nums = list(map(int, input().split()))
print("Tổng:", sum(nums))
print("Lớn nhất:", max(nums))
print("Sắp xếp:", sorted(nums))
`,
    },
    {
      id: 'fib',
      title: t('Dãy Fibonacci'),
      code: `def fib(n):
    a, b = 0, 1
    for _ in range(n):
        yield a
        a, b = b, a + b

print(list(fib(20)))
`,
    },
    {
      id: 'class',
      title: t('Lớp và đối tượng'),
      code: `from dataclasses import dataclass

@dataclass
class SinhVien:
    ten: str
    diem: float

    def xep_loai(self):
        return "Giỏi" if self.diem >= 8 else "Khá" if self.diem >= 6.5 else "Trung bình"

ds = [SinhVien("An", 8.5), SinhVien("Bình", 7.0), SinhVien("Chi", 5.5)]
for sv in sorted(ds, key=lambda s: -s.diem):
    print(f"{sv.ten:<6} {sv.diem:>4}  {sv.xep_loai()}")
`,
    },
  ],
  js: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `const name = 'Internet Stuff'
console.log(\`Xin chào từ \${name}!\`)
for (let i = 1; i <= 5; i++) console.log(i, '*', i, '=', i * i)
`,
    },
    {
      id: 'input',
      title: t('Đọc dữ liệu vào (stdin)'),
      stdin: '5\n3 8 1 9 4',
      code: `// input() đọc lần lượt từng dòng trong ô "Dữ liệu vào"
const n = Number(input())
const nums = input().split(' ').map(Number)
console.log('Tổng:', nums.reduce((a, b) => a + b, 0))
console.log('Lớn nhất:', Math.max(...nums))
console.log('Sắp xếp:', [...nums].sort((a, b) => a - b))
`,
    },
    {
      id: 'async',
      title: t('Bất đồng bộ (async/await)'),
      code: `const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

for (const step of ['Chuẩn bị', 'Đang chạy', 'Xong!']) {
  console.log(step)
  await sleep(500)
}
console.table([{ ten: 'An', diem: 8.5 }, { ten: 'Bình', diem: 7 }])
`,
    },
  ],
  ts: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `interface User {
  name: string
  age: number
}

const users: User[] = [
  { name: 'An', age: 21 },
  { name: 'Bình', age: 19 },
]

function greet(u: User): string {
  return \`Xin chào \${u.name}, \${u.age} tuổi\`
}

users.forEach((u) => console.log(greet(u)))
`,
    },
    {
      id: 'generic',
      title: t('Kiểu tổng quát (generic)'),
      code: `function groupBy<T, K extends string>(items: T[], key: (x: T) => K): Record<K, T[]> {
  const out = {} as Record<K, T[]>
  for (const it of items) (out[key(it)] ??= []).push(it)
  return out
}

const words = ['táo', 'tre', 'cam', 'chuối', 'thơm']
console.log(groupBy(words, (w) => w[0]))
`,
    },
  ],
  c: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `#include <stdio.h>

int main() {
    printf("Xin chao tu C!\\n");
    for (int i = 1; i <= 5; i++) {
        printf("%d * %d = %d\\n", i, i, i * i);
    }
    return 0;
}
`,
    },
    {
      id: 'input',
      title: t('Đọc dữ liệu vào (stdin)'),
      stdin: '5\n3 8 1 9 4',
      code: `#include <stdio.h>

int main() {
    int n, x, sum = 0, max = -2147483647;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        scanf("%d", &x);
        sum += x;
        if (x > max) max = x;
    }
    printf("Tong: %d\\nLon nhat: %d\\n", sum, max);
    return 0;
}
`,
    },
  ],
  cpp: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `#include <iostream>
using namespace std;

int main() {
    cout << "Xin chao tu C++!" << endl;
    for (int i = 1; i <= 5; i++) {
        cout << i << " * " << i << " = " << i * i << endl;
    }
    return 0;
}
`,
    },
    {
      id: 'input',
      title: t('Đọc dữ liệu vào (stdin)'),
      stdin: '10',
      code: `#include <iostream>
using namespace std;

long long fib(int n) {
    return n < 2 ? n : fib(n - 1) + fib(n - 2);
}

int main() {
    int n;
    cin >> n;
    for (int i = 0; i < n; i++) cout << fib(i) << " ";
    cout << endl;
    return 0;
}
`,
    },
  ],
}

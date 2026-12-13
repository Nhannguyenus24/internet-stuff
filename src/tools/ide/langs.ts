import { t } from '../../i18n/index.ts'

export type Lang =
  | 'python'
  | 'js'
  | 'ts'
  | 'c'
  | 'cpp'
  | 'lua'
  | 'ruby'
  | 'php'
  | 'sql'
  | 'java'
  | 'go'
  | 'rust'
  | 'csharp'
  | 'bash'
  | 'perl'
  | 'haskell'
  | 'r'
  | 'scala'
  | 'pascal'

export interface LangInfo {
  id: Lang
  label: string
  ext: string
  /** Tên file mặc định khi tạo mới */
  file: string
  mime: string
  /** local = chạy trong trình duyệt; online = gửi tới wandbox.org để biên dịch */
  where: 'local' | 'online'
  /** Tên ngôn ngữ trong danh sách trình biên dịch của Wandbox (để chọn trình biên dịch) */
  wandbox?: string
  /** Ưu tiên trình biên dịch có tên bắt đầu như vầy (vd. mono cho C#) */
  prefer?: string
}

export const LANGS: LangInfo[] = [
  { id: 'python', label: 'Python 3', ext: 'py', file: 'main.py', mime: 'text/x-python', where: 'local' },
  { id: 'js', label: 'JavaScript', ext: 'js', file: 'main.js', mime: 'text/javascript', where: 'local' },
  { id: 'ts', label: 'TypeScript', ext: 'ts', file: 'main.ts', mime: 'text/plain', where: 'local' },
  { id: 'c', label: 'C', ext: 'c', file: 'main.c', mime: 'text/x-c', where: 'local', wandbox: 'C', prefer: 'gcc' },
  {
    id: 'cpp',
    label: 'C++',
    ext: 'cpp',
    file: 'main.cpp',
    mime: 'text/x-c++',
    where: 'local',
    wandbox: 'C++',
    prefer: 'gcc',
  },
  { id: 'lua', label: 'Lua 5.4', ext: 'lua', file: 'main.lua', mime: 'text/x-lua', where: 'local' },
  { id: 'ruby', label: 'Ruby 4', ext: 'rb', file: 'main.rb', mime: 'text/x-ruby', where: 'local' },
  { id: 'php', label: 'PHP 8.4', ext: 'php', file: 'index.php', mime: 'application/x-php', where: 'local' },
  { id: 'sql', label: 'SQL (SQLite)', ext: 'sql', file: 'query.sql', mime: 'application/sql', where: 'local' },
  { id: 'java', label: 'Java', ext: 'java', file: 'Main.java', mime: 'text/x-java', where: 'online', wandbox: 'Java' },
  { id: 'go', label: 'Go', ext: 'go', file: 'main.go', mime: 'text/x-go', where: 'online', wandbox: 'Go' },
  { id: 'rust', label: 'Rust', ext: 'rs', file: 'main.rs', mime: 'text/x-rust', where: 'online', wandbox: 'Rust' },
  {
    id: 'csharp',
    label: 'C#',
    ext: 'cs',
    file: 'Program.cs',
    mime: 'text/x-csharp',
    where: 'online',
    wandbox: 'C#',
    prefer: 'mono',
  },
  {
    id: 'bash',
    label: 'Bash',
    ext: 'sh',
    file: 'script.sh',
    mime: 'application/x-sh',
    where: 'online',
    wandbox: 'Bash script',
  },
  { id: 'perl', label: 'Perl', ext: 'pl', file: 'main.pl', mime: 'text/x-perl', where: 'online', wandbox: 'Perl' },
  {
    id: 'haskell',
    label: 'Haskell',
    ext: 'hs',
    file: 'Main.hs',
    mime: 'text/x-haskell',
    where: 'online',
    wandbox: 'Haskell',
  },
  { id: 'r', label: 'R', ext: 'r', file: 'main.r', mime: 'text/x-r', where: 'online', wandbox: 'R' },
  {
    id: 'scala',
    label: 'Scala 3',
    ext: 'scala',
    file: 'Main.scala',
    mime: 'text/x-scala',
    where: 'online',
    wandbox: 'Scala',
  },
  {
    id: 'pascal',
    label: 'Pascal',
    ext: 'pas',
    file: 'main.pas',
    mime: 'text/x-pascal',
    where: 'online',
    wandbox: 'Pascal',
  },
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
  lua: 'lua',
  rb: 'ruby',
  php: 'php',
  sql: 'sql',
  java: 'java',
  go: 'go',
  rs: 'rust',
  cs: 'csharp',
  sh: 'bash',
  bash: 'bash',
  pl: 'perl',
  hs: 'haskell',
  r: 'r',
  scala: 'scala',
  pas: 'pascal',
}

/** Các đuôi file mở được (cho ô chọn file) */
export const OPEN_ACCEPT = [...Object.keys(EXT), 'txt', 'md', 'json', 'csv'].map((e) => '.' + e).join(',')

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
  lua: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `local name = "Internet Stuff"
print("Xin chào từ " .. name .. "!")
for i = 1, 5 do
  print(i .. " * " .. i .. " = " .. i * i)
end
`,
    },
    {
      id: 'input',
      title: t('Đọc dữ liệu vào (stdin)'),
      stdin: '5\n3 8 1 9 4',
      code: `local n = io.read("n")
local sum, max = 0, -math.huge
for _ = 1, n do
  local x = io.read("n")
  sum = sum + x
  if x > max then max = x end
end
print("Tổng:", sum)
print("Lớn nhất:", max)
`,
    },
  ],
  ruby: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `name = "Internet Stuff"
puts "Xin chào từ #{name}!"
(1..5).each { |i| puts "#{i} * #{i} = #{i * i}" }
`,
    },
    {
      id: 'input',
      title: t('Đọc dữ liệu vào (stdin)'),
      stdin: '5\n3 8 1 9 4',
      code: `n = gets.to_i
nums = gets.split.map(&:to_i)
puts "Tổng: #{nums.sum}"
puts "Lớn nhất: #{nums.max}"
puts "Sắp xếp: #{nums.sort.inspect}"
`,
    },
    {
      id: 'class',
      title: t('Lớp và đối tượng'),
      code: `class SinhVien
  attr_reader :ten, :diem

  def initialize(ten, diem)
    @ten, @diem = ten, diem
  end

  def xep_loai
    diem >= 8 ? "Giỏi" : diem >= 6.5 ? "Khá" : "Trung bình"
  end
end

ds = [SinhVien.new("An", 8.5), SinhVien.new("Bình", 7.0), SinhVien.new("Chi", 5.5)]
ds.sort_by { -_1.diem }.each { |sv| puts format("%-6s %4.1f  %s", sv.ten, sv.diem, sv.xep_loai) }
`,
    },
  ],
  php: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `<?php
$name = "Internet Stuff";
echo "Xin chào từ $name!\\n";
for ($i = 1; $i <= 5; $i++) {
    echo "$i * $i = " . $i * $i . "\\n";
}
`,
    },
    {
      id: 'input',
      title: t('Đọc dữ liệu vào (stdin)'),
      stdin: '5\n3 8 1 9 4',
      code: `<?php
$n = (int) trim(fgets(STDIN));
$nums = array_map('intval', explode(' ', trim(fgets(STDIN))));
echo "Tổng: " . array_sum($nums) . "\\n";
echo "Lớn nhất: " . max($nums) . "\\n";
sort($nums);
echo "Sắp xếp: " . implode(', ', $nums) . "\\n";
`,
    },
  ],
  sql: [
    {
      id: 'hello',
      title: t('Bảng và truy vấn'),
      code: `CREATE TABLE sinh_vien (id INTEGER PRIMARY KEY, ten TEXT, lop TEXT, diem REAL);

INSERT INTO sinh_vien (ten, lop, diem) VALUES
  ('An', '12A', 8.5), ('Bình', '12A', 7.0), ('Chi', '12B', 5.5),
  ('Dũng', '12B', 9.1), ('Hoa', '12A', 6.8);

SELECT ten, diem FROM sinh_vien WHERE diem >= 7 ORDER BY diem DESC;

SELECT lop, COUNT(*) AS so_hs, ROUND(AVG(diem), 2) AS diem_tb
FROM sinh_vien GROUP BY lop;
`,
    },
    {
      id: 'join',
      title: t('Nối bảng (JOIN)'),
      code: `CREATE TABLE khach (id INTEGER PRIMARY KEY, ten TEXT);
CREATE TABLE don (id INTEGER PRIMARY KEY, khach_id INTEGER, tien INTEGER);
INSERT INTO khach VALUES (1, 'An'), (2, 'Bình'), (3, 'Chi');
INSERT INTO don VALUES (1, 1, 120000), (2, 1, 80000), (3, 3, 250000);

SELECT k.ten, COUNT(d.id) AS so_don, COALESCE(SUM(d.tien), 0) AS tong_tien
FROM khach k LEFT JOIN don d ON d.khach_id = k.id
GROUP BY k.id ORDER BY tong_tien DESC;
`,
    },
  ],
  java: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `public class Main {
    public static void main(String[] args) {
        System.out.println("Xin chào từ Java!");
        for (int i = 1; i <= 5; i++) {
            System.out.println(i + " * " + i + " = " + i * i);
        }
    }
}
`,
    },
    {
      id: 'input',
      title: t('Đọc dữ liệu vào (stdin)'),
      stdin: '5\n3 8 1 9 4',
      code: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = sc.nextInt();
        Arrays.sort(a);
        System.out.println("Tổng: " + Arrays.stream(a).sum());
        System.out.println("Sắp xếp: " + Arrays.toString(a));
    }
}
`,
    },
  ],
  go: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `package main

import "fmt"

func main() {
	fmt.Println("Xin chào từ Go!")
	for i := 1; i <= 5; i++ {
		fmt.Printf("%d * %d = %d\\n", i, i, i*i)
	}
}
`,
    },
    {
      id: 'input',
      title: t('Đọc dữ liệu vào (stdin)'),
      stdin: '5\n3 8 1 9 4',
      code: `package main

import (
	"fmt"
	"sort"
)

func main() {
	var n int
	fmt.Scan(&n)
	a := make([]int, n)
	sum := 0
	for i := range a {
		fmt.Scan(&a[i])
		sum += a[i]
	}
	sort.Ints(a)
	fmt.Println("Tổng:", sum)
	fmt.Println("Sắp xếp:", a)
}
`,
    },
  ],
  rust: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `fn main() {
    println!("Xin chào từ Rust!");
    for i in 1..=5 {
        println!("{} * {} = {}", i, i, i * i);
    }
}
`,
    },
    {
      id: 'input',
      title: t('Đọc dữ liệu vào (stdin)'),
      stdin: '5\n3 8 1 9 4',
      code: `use std::io::{self, Read};

fn main() {
    let mut s = String::new();
    io::stdin().read_to_string(&mut s).unwrap();
    let mut it = s.split_whitespace().map(|x| x.parse::<i64>().unwrap());
    let n = it.next().unwrap() as usize;
    let mut a: Vec<i64> = it.take(n).collect();
    a.sort();
    println!("Tổng: {}", a.iter().sum::<i64>());
    println!("Sắp xếp: {:?}", a);
}
`,
    },
  ],
  csharp: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `using System;

class Program
{
    static void Main()
    {
        Console.WriteLine("Xin chào từ C#!");
        for (int i = 1; i <= 5; i++)
            Console.WriteLine($"{i} * {i} = {i * i}");
    }
}
`,
    },
    {
      id: 'input',
      title: t('Đọc dữ liệu vào (stdin)'),
      stdin: '5\n3 8 1 9 4',
      code: `using System;
using System.Linq;

class Program
{
    static void Main()
    {
        int n = int.Parse(Console.ReadLine());
        var a = Console.ReadLine().Split(' ').Select(int.Parse).OrderBy(x => x).ToArray();
        Console.WriteLine($"Tổng: {a.Sum()}");
        Console.WriteLine($"Sắp xếp: {string.Join(", ", a)}");
    }
}
`,
    },
  ],
  bash: [
    {
      id: 'hello',
      title: t('Xin chào'),
      stdin: 'An\nBình\nChi',
      code: `#!/bin/bash
echo "Xin chào từ Bash!"
for i in {1..5}; do
  echo "$i * $i = $((i * i))"
done
while read -r name; do
  echo "Chào $name"
done
`,
    },
  ],
  perl: [
    {
      id: 'hello',
      title: t('Xin chào'),
      stdin: '3 8 1 9 4',
      code: `use strict;
use warnings;

print "Xin chào từ Perl!\\n";
my @nums = split ' ', <STDIN>;
my $sum = 0;
$sum += $_ for @nums;
print "Tổng: $sum\\n";
print "Sắp xếp: @{[ sort { $a <=> $b } @nums ]}\\n";
`,
    },
  ],
  haskell: [
    {
      id: 'hello',
      title: t('Xin chào'),
      stdin: '3 8 1 9 4',
      code: `import Data.List (sort)

main :: IO ()
main = do
  putStrLn "Xin chào từ Haskell!"
  nums <- map read . words <$> getLine :: IO [Int]
  putStrLn $ "Tổng: " ++ show (sum nums)
  putStrLn $ "Sắp xếp: " ++ show (sort nums)
  print [x * x | x <- [1 .. 5 :: Int]]
`,
    },
  ],
  r: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `cat("Xin chào từ R!\\n")
x <- c(3, 8, 1, 9, 4)
cat("Trung bình:", mean(x), "\\n")
cat("Độ lệch chuẩn:", round(sd(x), 3), "\\n")
print(summary(x))
`,
    },
  ],
  scala: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `@main def run(): Unit =
  println("Xin chào từ Scala!")
  for i <- 1 to 5 do println(s"$i * $i = \${i * i}")
  val nums = List(3, 8, 1, 9, 4)
  println(s"Sắp xếp: \${nums.sorted.mkString(", ")}")
`,
    },
  ],
  pascal: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `program XinChao;
var
  i: integer;
begin
  writeln('Xin chao tu Pascal!');
  for i := 1 to 5 do
    writeln(i, ' * ', i, ' = ', i * i);
end.
`,
    },
  ],
}

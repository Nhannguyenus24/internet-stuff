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
print(f"Hello from {name}!")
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
print("Sum:", sum(nums))
print("Max:", max(nums))
print("Sorted:", sorted(nums))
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
class Student:
    name: str
    score: float

    def grade(self):
        return "A" if self.score >= 8 else "B" if self.score >= 6.5 else "C"

students = [Student("Alice", 8.5), Student("Bob", 7.0), Student("Carol", 5.5)]
for st in sorted(students, key=lambda s: -s.score):
    print(f"{st.name:<6} {st.score:>4}  {st.grade()}")
`,
    },
  ],
  js: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `const name = 'Internet Stuff'
console.log(\`Hello from \${name}!\`)
for (let i = 1; i <= 5; i++) console.log(i, '*', i, '=', i * i)
`,
    },
    {
      id: 'input',
      title: t('Đọc dữ liệu vào (stdin)'),
      stdin: '5\n3 8 1 9 4',
      code: `// input() reads the "Input" tab one line at a time
const n = Number(input())
const nums = input().split(' ').map(Number)
console.log('Sum:', nums.reduce((a, b) => a + b, 0))
console.log('Max:', Math.max(...nums))
console.log('Sorted:', [...nums].sort((a, b) => a - b))
`,
    },
    {
      id: 'async',
      title: t('Bất đồng bộ (async/await)'),
      code: `const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

for (const step of ['Preparing', 'Running', 'Done!']) {
  console.log(step)
  await sleep(500)
}
console.table([{ name: 'Alice', score: 8.5 }, { name: 'Bob', score: 7 }])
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
  { name: 'Alice', age: 21 },
  { name: 'Bob', age: 19 },
]

function greet(u: User): string {
  return \`Hello \${u.name}, age \${u.age}\`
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

const words = ['apple', 'avocado', 'banana', 'blueberry', 'cherry']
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
    printf("Hello from C!\\n");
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
    printf("Sum: %d\\nMax: %d\\n", sum, max);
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
    cout << "Hello from C++!" << endl;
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
print("Hello from " .. name .. "!")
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
print("Sum:", sum)
print("Max:", max)
`,
    },
  ],
  ruby: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `name = "Internet Stuff"
puts "Hello from #{name}!"
(1..5).each { |i| puts "#{i} * #{i} = #{i * i}" }
`,
    },
    {
      id: 'input',
      title: t('Đọc dữ liệu vào (stdin)'),
      stdin: '5\n3 8 1 9 4',
      code: `n = gets.to_i
nums = gets.split.map(&:to_i)
puts "Sum: #{nums.sum}"
puts "Max: #{nums.max}"
puts "Sorted: #{nums.sort.inspect}"
`,
    },
    {
      id: 'class',
      title: t('Lớp và đối tượng'),
      code: `class Student
  attr_reader :name, :score

  def initialize(name, score)
    @name, @score = name, score
  end

  def grade
    score >= 8 ? "A" : score >= 6.5 ? "B" : "C"
  end
end

students = [Student.new("Alice", 8.5), Student.new("Bob", 7.0), Student.new("Carol", 5.5)]
students.sort_by { -_1.score }.each { |st| puts format("%-6s %4.1f  %s", st.name, st.score, st.grade) }
`,
    },
  ],
  php: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `<?php
$name = "Internet Stuff";
echo "Hello from $name!\\n";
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
echo "Sum: " . array_sum($nums) . "\\n";
echo "Max: " . max($nums) . "\\n";
sort($nums);
echo "Sorted: " . implode(', ', $nums) . "\\n";
`,
    },
  ],
  sql: [
    {
      id: 'hello',
      title: t('Bảng và truy vấn'),
      code: `CREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT, class TEXT, score REAL);

INSERT INTO students (name, class, score) VALUES
  ('Alice', '12A', 8.5), ('Bob', '12A', 7.0), ('Carol', '12B', 5.5),
  ('Dave', '12B', 9.1), ('Eve', '12A', 6.8);

SELECT name, score FROM students WHERE score >= 7 ORDER BY score DESC;

SELECT class, COUNT(*) AS students_count, ROUND(AVG(score), 2) AS avg_score
FROM students GROUP BY class;
`,
    },
    {
      id: 'join',
      title: t('Nối bảng (JOIN)'),
      code: `CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER, amount INTEGER);
INSERT INTO customers VALUES (1, 'Alice'), (2, 'Bob'), (3, 'Carol');
INSERT INTO orders VALUES (1, 1, 120000), (2, 1, 80000), (3, 3, 250000);

SELECT c.name, COUNT(o.id) AS order_count, COALESCE(SUM(o.amount), 0) AS total
FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
GROUP BY c.id ORDER BY total DESC;
`,
    },
  ],
  java: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello from Java!");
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
        System.out.println("Sum: " + Arrays.stream(a).sum());
        System.out.println("Sorted: " + Arrays.toString(a));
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
	fmt.Println("Hello from Go!")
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
	fmt.Println("Sum:", sum)
	fmt.Println("Sorted:", a)
}
`,
    },
  ],
  rust: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `fn main() {
    println!("Hello from Rust!");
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
    println!("Sum: {}", a.iter().sum::<i64>());
    println!("Sorted: {:?}", a);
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
        Console.WriteLine("Hello from C#!");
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
        Console.WriteLine($"Sum: {a.Sum()}");
        Console.WriteLine($"Sorted: {string.Join(", ", a)}");
    }
}
`,
    },
  ],
  bash: [
    {
      id: 'hello',
      title: t('Xin chào'),
      stdin: 'Alice\nBob\nCarol',
      code: `#!/bin/bash
echo "Hello from Bash!"
for i in {1..5}; do
  echo "$i * $i = $((i * i))"
done
while read -r name; do
  echo "Hi $name"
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

print "Hello from Perl!\\n";
my @nums = split ' ', <STDIN>;
my $sum = 0;
$sum += $_ for @nums;
print "Sum: $sum\\n";
print "Sorted: @{[ sort { $a <=> $b } @nums ]}\\n";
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
  putStrLn "Hello from Haskell!"
  nums <- map read . words <$> getLine :: IO [Int]
  putStrLn $ "Sum: " ++ show (sum nums)
  putStrLn $ "Sorted: " ++ show (sort nums)
  print [x * x | x <- [1 .. 5 :: Int]]
`,
    },
  ],
  r: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `cat("Hello from R!\\n")
x <- c(3, 8, 1, 9, 4)
cat("Mean:", mean(x), "\\n")
cat("Std dev:", round(sd(x), 3), "\\n")
print(summary(x))
`,
    },
  ],
  scala: [
    {
      id: 'hello',
      title: t('Xin chào'),
      code: `@main def run(): Unit =
  println("Hello from Scala!")
  for i <- 1 to 5 do println(s"$i * $i = \${i * i}")
  val nums = List(3, 8, 1, 9, 4)
  println(s"Sorted: \${nums.sorted.mkString(", ")}")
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
  writeln('Hello from Pascal!');
  for i := 1 to 5 do
    writeln(i, ' * ', i, ' = ', i * i);
end.
`,
    },
  ],
}

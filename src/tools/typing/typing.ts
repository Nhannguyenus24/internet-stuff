/** Lõi của bài kiểm tra tốc độ gõ: danh sách từ, sinh đề, chấm điểm. Không phụ thuộc React. */


// Từ tiếng Anh thông dụng (viết thường)
const EN = `the be to of and a in that have it for not on with he as you do at this but his by from they we say her she
or an will my one all would there their what so up out if about who get which go me when make can like time no just him
know take people into year your good some could them see other than then now look only come its over think also back after
use two how our work first well way even new want because any these give day most us great between need large often hand
high place hold turn here why help ask men change went light kind off play spell air away animal house point page letter
mother answer found study still learn should world very through just form sentence low line differ cause much mean before
move right boy old too same tell does set three must home read land different again small end put large such follow act
show around form never last left late run while press close night real life few north open seem together next white
children begin got walk example ease paper group always music those both mark book carry took science eat room friend began
idea fish mountain stop once base hear horse cut sure watch color face wood main enough plain girl usual young ready above
ever red list though feel talk bird soon body dog family direct pose leave song measure door product black short numeral
class wind question happen complete ship area half rock order fire south problem piece told knew pass since top whole king
space heard best hour better true during hundred five remember step early west ground interest reach fast verb sing listen
six table travel less morning ten simple several vowel toward war lay against pattern slow center love person money serve
appear road map rain rule govern pull cold notice voice unit power town fine certain fly fall lead cry dark machine note
wait plan figure star box noun field rest correct able pound done beauty drive stood contain front teach week final gave
green quick develop ocean warm free minute strong special mind behind clear tail produce fact street inch multiply nothing
course stay wheel full force blue object decide surface deep moon island foot system busy test record boat common gold
possible plane age dry wonder laugh thousand ago ran check game shape yes hot miss brought heat snow tire bring distant fill
east paint language among`

// Tiếng/từ tiếng Việt thông dụng (mỗi "từ" là một tiếng, như cách gõ thật)
const VI = `và của có là không người một những được cho trong này đã với các để khi đến cũng như thì nhưng ra làm từ nhiều
về năm theo hơn sẽ lại đó nói đi biết rất nào đây sau phải ta còn họ vào chúng tôi bạn gì mình nhà trên ngày thời mới
lớn nước việc anh em con cái chỉ đều vì nên nếu đang hay vẫn bị tại trước rồi hai ba bốn năm sáu bảy tám chín mười đầu
cuối giữa ngoài dưới trời đất sông núi biển cây hoa lá mưa nắng gió mây trăng sao sáng tối chiều đêm sớm muộn nhanh
chậm cao thấp dài ngắn xa gần đẹp xấu tốt mạnh yếu vui buồn yêu thương nhớ quên học hỏi đọc viết nghe nhìn thấy hiểu
nghĩ muốn cần thích sống chết ăn uống ngủ chơi đứng ngồi chạy bay mở đóng mua bán cho nhận gửi chờ đợi giúp tìm hiểu
gặp chào cảm ơn xin lỗi đường phố chợ trường lớp bàn ghế sách vở bút giấy cửa sổ phòng bếp xe tàu thuyền máy điện
thoại tiền giờ phút tuần tháng mùa xuân hạ thu đông bắc nam tây trái phải trên dưới bên cạnh trong ngoài mẹ cha ông bà
anh chị em bạn bè thầy cô bác chú dì cậu mợ con cháu đời đất nước quê hương lòng tim tay chân mắt miệng tóc
tiếng chữ câu bài văn thơ nhạc hát múa vẽ tranh màu xanh đỏ vàng trắng đen tím hồng nâu xám cam chuyện điều cách
thế nào bao giờ đâu ai sao vậy thật lắm quá hết cùng mỗi mọi luôn chưa từng sắp vừa mãi đôi khi thường hôm nay mai
qua kia ấy kìa nhỉ nhé chứ mà nữa thôi đấy`

// Tiếng Tây Ban Nha
const ES = `de la que el en y a los se del las un por con no una su para es al lo como más pero sus le ya o este sí
porque esta entre cuando muy sin sobre también me hasta hay donde quien desde todo nos durante todos uno les ni contra
otros ese eso ante ellos esto antes algunos qué unos yo otro otras otra él tanto esa estos mucho nada muchos cual poco
ella estar estas algo nosotros mi tú te tu casa tiempo día año vez hombre mujer vida mundo país ciudad agua tierra
noche mañana tarde gente niño madre padre hijo amigo trabajo escuela libro mesa puerta calle coche camino mano ojo
cabeza corazón palabra nombre historia momento lugar forma parte cosa caso grupo hora semana mes ser haber tener hacer
poder decir ir ver dar saber querer llegar pasar deber poner parecer quedar creer hablar llevar dejar seguir encontrar
llamar venir pensar salir volver tomar conocer vivir sentir tratar mirar contar empezar esperar buscar entrar trabajar
escribir perder entender pedir recibir recordar terminar aparecer conseguir comenzar servir necesitar leer caer cambiar
crear abrir oír acabar grande nuevo bueno primero último largo mejor mismo alto pequeño viejo joven claro blanco negro
rojo verde azul feliz fácil difícil rápido lento siempre nunca ahora aquí allí hoy ayer luego bien mal casi solo así
pronto dos tres cuatro cinco seis siete ocho nueve diez cien mil`

// Tiếng Pháp
const FR = `le la les de des du un une et à en que qui dans pour pas sur au avec ce il elle ils elles nous vous on je tu
se ne plus par son sa ses leur mais ou comme tout bien être avoir faire dire aller voir savoir pouvoir vouloir venir
devoir prendre trouver donner parler aimer passer mettre croire penser rester partir sortir arriver connaître entendre
comprendre attendre rendre vivre tenir sembler laisser porter chercher écrire lire jouer manger dormir ouvrir fermer
suivre perdre appeler finir commencer temps jour année fois homme femme enfant vie monde pays ville eau terre nuit
matin soir gens main tête yeux mot nom maison porte rue voiture chemin travail école livre table chose part moment lieu
heure semaine mois père mère fils fille ami frère histoire question raison soleil mer ciel arbre fleur chat chien pain
lait café grand petit nouveau bon beau vieux jeune long haut premier dernier même autre seul blanc noir rouge vert bleu
facile difficile heureux toujours jamais maintenant ici là aujourd'hui hier demain très trop peu beaucoup encore déjà
aussi alors après avant pendant depuis sans sous entre chez vers deux trois quatre cinq six sept huit neuf dix cent
mille`

// Tiếng Đức (danh từ viết hoa như chính tả tiếng Đức)
const DE = `der die das und in den von zu mit sich des auf für ist im dem nicht ein eine als auch es an werden aus er hat
dass sie nach wird bei einer um am sind noch wie einem über einen so zum war haben nur oder aber vor zur bis mehr durch
man sein wurde hatte kann gegen vom können schon wenn seine ihre dann unter wir soll ich diese wieder keine zwischen
immer was gibt alle seit muss doch wo jetzt damit einmal ihr kein machen gehen kommen sehen geben wissen stehen finden
bleiben liegen heißen denken nehmen tun glauben halten nennen zeigen führen sprechen bringen leben fahren meinen fragen
kennen stellen spielen arbeiten brauchen folgen lernen verstehen setzen bekommen beginnen erzählen versuchen schreiben
laufen erklären sitzen ziehen fallen suchen legen Jahr Zeit Mann Frau Kind Tag Haus Welt Leben Hand Auge Weg Wort Stadt
Land Arbeit Schule Buch Tisch Tür Straße Auto Wasser Nacht Abend Woche Monat Vater Mutter Freund Bruder Schwester Sohn
Tochter Geschichte Frage Sonne Himmel Baum Blume Hund Katze Brot Kaffee Name Kopf Herz Ende Teil Platz groß klein neu
alt gut schön lang hoch jung gleich andere weiß schwarz rot grün blau leicht schwer glücklich schnell langsam heute
gestern morgen hier dort sehr viel wenig oft nie ohne zwei drei vier fünf sechs sieben acht neun zehn hundert`

// Tiếng Bồ Đào Nha
const PT = `de a o que e do da em um para é com não uma os no se na por mais as dos como mas foi ao ele das tem à seu sua
ou ser quando muito há nos já está eu também só pelo pela até isso ela entre era depois sem mesmo aos ter seus quem nas
me esse eles estão você tinha foram essa nem suas meu minha nós tenho lhe deles este dele tu te nosso nossa casa tempo
dia ano vez homem mulher vida mundo país cidade água terra noite manhã tarde gente criança mãe pai filho amigo trabalho
escola livro mesa porta rua carro caminho mão olho cabeça coração palavra nome história momento lugar forma parte coisa
grupo hora semana mês fazer poder dizer ir ver dar saber querer chegar passar dever parecer ficar falar levar deixar
seguir encontrar chamar vir pensar sair voltar tomar conhecer viver sentir olhar contar começar esperar buscar entrar
trabalhar escrever perder entender pedir receber lembrar abrir ler cair mudar grande novo bom primeiro último longo
melhor próprio alto pequeno velho jovem claro branco preto vermelho verde azul feliz fácil difícil rápido sempre nunca
agora aqui ali hoje ontem amanhã bem mal quase assim dois três quatro cinco seis sete oito nove dez cem mil`

// Tiếng Ý
const IT = `di che e la il un a per non in una sono mi ho lo ma ti le si ci è con da io cosa no se questo tu bene mio
solo come qui del più lei hai chi lui nel ha me tutto della fatto alla sì te niente ora perché vuoi suo sua anche così
grazie fare essere avere dire andare vedere dare sapere volere venire dovere potere stare prendere trovare parlare
pensare lasciare portare credere chiamare tenere sentire tornare conoscere vivere guardare aspettare capire scrivere
leggere aprire mangiare dormire giocare lavorare casa tempo giorno anno volta uomo donna vita mondo paese città acqua
terra notte mattina sera gente bambino madre padre figlio amico lavoro scuola libro tavolo porta strada macchina mano
occhio testa cuore parola nome storia momento posto parte settimana mese sole mare cielo albero fiore cane gatto pane
caffè grande piccolo nuovo buono bello vecchio giovane lungo alto primo ultimo stesso altro bianco nero rosso verde
azzurro felice facile difficile veloce sempre mai adesso oggi ieri domani molto poco ancora già dopo prima senza sotto
sopra due tre quattro cinque sei sette otto nove dieci cento mille`

// Tiếng Nga (bỏ các từ có chữ ё vì nhiều bàn phím gõ thành е)
const RU = `и в не на я быть он с что а по это она этот к но они мы как из у который то за свой весь год от так о для ты
же все тот мочь вы человек такой его сказать только или бы себя один уже до время если сам когда другой вот говорить
наш мой знать стать при чтобы дело жизнь кто первый очень два день новый рука даже во со раз где там под можно ну
какой после их работа без самый потом надо хотеть ли слово идти большой должен место иметь сейчас тут лицо каждый друг
нет теперь ни глаз тоже тогда видеть вопрос через да здесь дом сторона думать сделать страна жить чем мир последний
случай голова более делать смотреть просто конечно сила конец перед несколько вид всегда работать между три жена дверь
земля вода город ночь утро вечер мама папа сын дочь книга стол улица машина дорога сердце имя история неделя месяц
солнце небо дерево цветок собака кошка хлеб чай хороший старый молодой длинный высокий маленький белый красный синий
трудный быстро медленно сегодня вчера завтра много мало четыре пять шесть семь восемь девять десять сто тысяча`

// Tiếng Indonesia
const ID = `yang dan di itu dengan untuk tidak ini dari dalam akan pada juga saya ke karena tersebut bisa ada mereka lebih
kami sudah atau saat telah oleh menjadi orang kita satu dua tiga empat lima enam tujuh delapan sembilan sepuluh seratus
seribu hari tahun waktu rumah air tanah malam pagi sore anak ibu ayah teman kerja sekolah buku meja pintu jalan mobil
tangan mata kepala hati kata nama cerita tempat bagian hal jam minggu bulan matahari langit pohon bunga anjing kucing
roti kopi besar kecil baru baik bagus lama panjang tinggi muda pertama terakhir sama lain putih hitam merah hijau biru
senang mudah sulit cepat lambat selalu pernah sekarang sini sana kemarin besok sangat banyak sedikit lagi sebelum
sesudah tanpa makan minum tidur pergi datang melihat mendengar berbicara membaca menulis belajar bermain bekerja membuat
memberi mengambil tahu mau harus suka cinta hidup duduk berdiri berjalan berlari membuka menutup membeli menjual mencari
menemukan menunggu membantu bertanya menjawab`

/** Các ngôn ngữ có đề gõ, theo thứ tự hiện trong ô chọn (tên viết bằng chính ngôn ngữ đó). */
export const TYPING_LANGS = [
  { id: 'en', label: 'English' },
  { id: 'vi', label: 'Tiếng Việt' },
  { id: 'es', label: 'Español' },
  { id: 'fr', label: 'Français' },
  { id: 'de', label: 'Deutsch' },
  { id: 'pt', label: 'Português' },
  { id: 'it', label: 'Italiano' },
  { id: 'ru', label: 'Русский' },
  { id: 'id', label: 'Bahasa Indonesia' },
] as const

export type TypingLang = (typeof TYPING_LANGS)[number]['id']

export const isTypingLang = (v: unknown): v is TypingLang => TYPING_LANGS.some((l) => l.id === v)

/** Tách danh sách, bỏ từ trùng — kể cả khác nhau chỉ ở chữ hoa như "leben"/"Leben" (giữ lần xuất hiện đầu). */
function toList(text: string): string[] {
  const seen = new Set<string>()
  return text.split(/\s+/).filter((w) => {
    const key = w.toLowerCase()
    if (!w || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export const WORD_LISTS: Record<TypingLang, string[]> = {
  en: toList(EN),
  vi: toList(VI),
  es: toList(ES),
  fr: toList(FR),
  de: toList(DE),
  pt: toList(PT),
  it: toList(IT),
  ru: toList(RU),
  id: toList(ID),
}

export interface GenOptions {
  punctuation: boolean
  numbers: boolean
}

const capitalize = (w: string, lang: TypingLang) => w.charAt(0).toLocaleUpperCase(lang) + w.slice(1)

/** Dạng gốc của một từ trong đề (bỏ dấu câu, ngoặc kép, chữ hoa) — để nhận ra từ đã dùng. */
const baseOf = (w: string, lang: TypingLang) => w.replace(/^"|[".,?!:]+$/g, '').toLocaleLowerCase(lang)

function shuffle<T>(items: T[]): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Sinh `count` từ tiếp theo, ngẫu nhiên và KHÔNG lặp lại: mỗi từ trong danh sách chỉ xuất hiện một lần cho tới khi
 * đã dùng hết cả danh sách (như rút bài từ một bộ bài đã xáo). `previous` là các từ đã có trong đề (khi nối thêm từ
 * ở chế độ tính giờ) — chúng được coi là đã dùng. Khi dùng hết danh sách, bộ bài được xáo lại nhưng vẫn tránh nửa
 * số từ vừa gặp gần nhất, nên không có từ nào lặp lại ở gần nhau.
 */
export function generateWords(
  lang: TypingLang,
  count: number,
  opts: GenOptions,
  previous: readonly string[] = [],
): string[] {
  const list = WORD_LISTS[lang]
  const recent = previous.map((w) => baseOf(w, lang)).filter((b) => !/^\d+$/.test(b))
  const used = new Set(recent)
  let deck = shuffle(list.filter((w) => !used.has(baseOf(w, lang))))
  const out: string[] = []
  let last = previous.at(-1)
  for (let i = 0; i < count; i++) {
    let w: string
    if (opts.numbers && Math.random() < 0.1) {
      w = String(Math.floor(Math.random() * (Math.random() < 0.5 ? 100 : 10000)))
    } else {
      if (deck.length === 0) {
        // Hết bộ bài: xáo lại, tránh nửa số từ gặp gần nhất
        const avoid = new Set(recent.slice(-Math.floor(list.length / 2)))
        deck = shuffle(list.filter((x) => !avoid.has(baseOf(x, lang))))
      }
      w = deck.pop()!
      recent.push(baseOf(w, lang))
    }
    if (opts.punctuation) {
      const sentenceStart = last === undefined || /[.?!]"?$/.test(last)
      if (sentenceStart) w = capitalize(w, lang)
      const r = Math.random()
      if (r < 0.08) w += '.'
      else if (r < 0.15) w += ','
      else if (r < 0.17) w += '?'
      else if (r < 0.19) w += '!'
      else if (r < 0.21) w += ':'
      else if (r < 0.23) w = `"${w}"`
    }
    out.push(w)
    last = w
  }
  return out
}

export interface CharCounts {
  correct: number
  incorrect: number
  /** Gõ thừa sau khi đã hết từ */
  extra: number
  /** Bỏ qua (bấm cách khi chưa gõ hết từ) */
  missed: number
}

/** Đếm ký tự đúng/sai/thừa/thiếu của một từ. `committed` = đã bấm cách qua từ này. */
export function countChars(target: string, typed: string, committed: boolean): CharCounts {
  const c: CharCounts = { correct: 0, incorrect: 0, extra: 0, missed: 0 }
  const a = [...target]
  const b = [...typed]
  for (let i = 0; i < b.length; i++) {
    if (i >= a.length) c.extra++
    else if (a[i] === b[i]) c.correct++
    else c.incorrect++
  }
  if (committed && b.length < a.length) c.missed += a.length - b.length
  return c
}

export interface Sample {
  /** Giây thứ mấy (từ 1) */
  second: number
  /** WPM tính dồn tới giây này */
  wpm: number
  /** Tốc độ thô chỉ trong giây này */
  raw: number
  /** Số lần gõ sai trong giây này */
  errors: number
}

export interface TestResult {
  wpm: number
  raw: number
  accuracy: number
  consistency: number
  seconds: number
  chars: CharCounts
  samples: Sample[]
}

/**
 * Ký tự "có ích" cho WPM: các từ gõ đúng hoàn toàn + dấu cách sau chúng (giống cách tính WPM phổ biến:
 * 5 ký tự = 1 từ). `current` là từ đang gõ dở — chỉ được tính nếu khớp đúng phần đã gõ và là từ cuối của bài.
 */
export function usefulChars(words: string[], typed: string[], finalWordComplete: boolean, current: string): number {
  let n = 0
  typed.forEach((w, i) => {
    if (w === words[i]) n += [...w].length + 1
  })
  if (finalWordComplete && current === words[typed.length]) n += [...current].length
  return n
}

export const wpmOf = (chars: number, seconds: number) => (seconds > 0 ? chars / 5 / (seconds / 60) : 0)

/** Độ đều tay: 100% khi tốc độ thô mỗi giây như nhau; giảm theo hệ số biến thiên. */
export function consistency(raws: number[]): number {
  if (raws.length < 2) return 100
  const mean = raws.reduce((s, x) => s + x, 0) / raws.length
  if (mean === 0) return 0
  const sd = Math.sqrt(raws.reduce((s, x) => s + (x - mean) ** 2, 0) / raws.length)
  return Math.max(0, Math.min(100, 100 * (1 - sd / mean)))
}

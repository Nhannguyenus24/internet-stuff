/** Lõi của bài kiểm tra tốc độ gõ: danh sách từ, sinh đề, chấm điểm. Không phụ thuộc React. */

export type TypingLang = 'en' | 'vi'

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
  .split(/\s+/)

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
  .split(/\s+/)

export const WORD_LISTS: Record<TypingLang, string[]> = { en: EN.filter(Boolean), vi: VI.filter(Boolean) }

export interface GenOptions {
  punctuation: boolean
  numbers: boolean
}

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]
const capitalize = (w: string, lang: TypingLang) => w.charAt(0).toLocaleUpperCase(lang) + w.slice(1)

/**
 * Sinh `count` từ tiếp theo. `prev` là từ đứng ngay trước (để biết có đang ở đầu câu không và tránh lặp
 * cùng một từ hai lần liền).
 */
export function generateWords(lang: TypingLang, count: number, opts: GenOptions, prev?: string): string[] {
  const list = WORD_LISTS[lang]
  const out: string[] = []
  let last = prev
  for (let i = 0; i < count; i++) {
    let w: string
    if (opts.numbers && Math.random() < 0.1) {
      w = String(Math.floor(Math.random() * (Math.random() < 0.5 ? 100 : 10000)))
    } else {
      do w = pick(list)
      while (list.length > 1 && w === last)
    }
    if (opts.punctuation) {
      const sentenceStart = last === undefined || /[.?!]$/.test(last)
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

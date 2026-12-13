import { t } from '../../i18n/index.ts'
import LatinGame, { RulesList } from './LatinGame.tsx'

export default function CalcudokuPage() {
  return (
    <LatinGame
      kind="calcudoku"
      storageKey="game-calcudoku"
      title={t('Calcudoku')}
      description={t('Điền 1…n sao cho mỗi hàng, mỗi cột không lặp số và mỗi lồng ra đúng kết quả phép tính. Lưới 4×4 đến 9×9.')}
      sizes={[4, 5, 6, 7, 8, 9]}
      defaultSize={6}
      hideOpsOption
      rules={
        <RulesList
          items={[
            t('Lưới n×n: điền các số từ 1 đến n, mỗi hàng và mỗi cột có đủ các số, không số nào lặp lại.'),
            t('Lưới được chia thành các lồng viền đậm. Góc trên lồng ghi kết quả và phép tính (+ − × ÷): các số trong lồng tính theo phép đó phải ra đúng kết quả.'),
            t('Với phép trừ và phép chia (lồng 2 ô), lấy số lớn trừ hoặc chia cho số nhỏ, thứ tự ô không quan trọng.'),
            t('Lồng 1 ô chỉ ghi một số: đó chính là số của ô.'),
            t('Trong một lồng, số được phép lặp lại nếu các ô đó không cùng hàng hoặc cùng cột.'),
            t('Chế độ "Ẩn phép tính": chỉ thấy kết quả, bạn phải tự đoán phép nào (cộng, trừ, nhân hay chia) cho ra số đó.'),
            t('Bấm một ô rồi bấm số (hoặc gõ phím số). Bật "Ghi chú" để ghi các khả năng nhỏ trong ô. Câu đố luôn có đúng một lời giải.'),
          ]}
        />
      }
    />
  )
}

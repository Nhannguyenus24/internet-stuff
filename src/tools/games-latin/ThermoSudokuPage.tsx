import { t } from '../../i18n/index.ts'
import LatinGame, { RulesList } from './LatinGame.tsx'

export default function ThermoSudokuPage() {
  return (
    <LatinGame
      kind="thermo"
      storageKey="game-thermo-sudoku"
      title={t('Sudoku nhiệt kế')}
      description={t('Sudoku 9×9 hoặc 6×6 có thêm các nhiệt kế: số trên nhiệt kế phải tăng dần tính từ bầu.')}
      sizes={[6, 9]}
      defaultSize={9}
      rules={
        <RulesList
          items={[
            t('Luật sudoku thường: mỗi hàng, mỗi cột và mỗi khối viền đậm chứa đủ các số từ 1 đến 9 (lưới 6×6: 1 đến 6, khối 3×2), không lặp.'),
            t('Mỗi nhiệt kế gồm một bầu tròn và một ống. Các số dọc theo nhiệt kế phải tăng ngặt kể từ bầu: ô ở bầu nhỏ nhất, càng xa bầu càng lớn.'),
            t('Các số trên nhiệt kế không cần liên tiếp, chỉ cần tăng — ví dụ 2, 5, 6, 9.'),
            t('Mẹo: trên lưới 9×9, nhiệt kế dài k ô thì bầu không thể lớn hơn 10 − k và đầu ống không thể nhỏ hơn k.'),
            t('Bấm một ô rồi bấm số (hoặc gõ phím số). Bật "Ghi chú" để ghi các khả năng nhỏ trong ô. Câu đố luôn có đúng một lời giải.'),
          ]}
        />
      }
    />
  )
}

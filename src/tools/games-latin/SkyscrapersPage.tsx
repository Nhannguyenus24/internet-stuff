import { t } from '../../i18n/index.ts'
import LatinGame, { RulesList } from './LatinGame.tsx'

export default function SkyscrapersPage() {
  return (
    <LatinGame
      kind="skyscrapers"
      storageKey="game-skyscrapers"
      title={t('Skyscrapers — nhà chọc trời')}
      description={t('Xếp các toà nhà cao 1…n vào lưới sao cho số toà nhìn thấy từ mỗi mép khớp với gợi ý. Lưới 4×4 đến 7×7.')}
      sizes={[4, 5, 6, 7]}
      defaultSize={5}
      rules={
        <RulesList
          items={[
            t('Mỗi ô là một toà nhà cao từ 1 đến n tầng. Mỗi hàng và mỗi cột có đủ các độ cao, không lặp.'),
            t('Số bên ngoài lưới cho biết đứng ở đó nhìn vào dãy sẽ thấy bao nhiêu toà nhà: toà cao hơn che khuất mọi toà thấp hơn phía sau nó.'),
            t('Gợi ý 1: toà ngay sát mép là toà cao nhất (n). Gợi ý n: các toà xếp tăng dần 1, 2, …, n tính từ mép.'),
            t('Ô có số đậm sẵn là cho trước. Độ khó cao hơn thì bớt gợi ý quanh mép.'),
            t('Bấm một ô rồi bấm số (hoặc gõ phím số). Bật "Ghi chú" để ghi các khả năng nhỏ trong ô. Câu đố luôn có đúng một lời giải.'),
          ]}
        />
      }
    />
  )
}

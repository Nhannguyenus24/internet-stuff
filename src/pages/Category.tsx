import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { categoryDescription, categoryHeading } from '../lib/seo.ts'
import { tools } from '../tools/registry.tsx'
import { CATEGORY_LABELS, type Category } from '../tools/types.ts'
import ToolGrid from '../components/ToolGrid.tsx'

/** Trang riêng của một nhóm (`/tools/<mã>`): để Google có một trang cho các từ khoá kiểu "công cụ PDF online". */
export default function CategoryPage({ category }: { category: Category }) {
  const items = tools.filter((x) => x.category === category)
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" component="h1" gutterBottom>
          {categoryHeading(CATEGORY_LABELS[category], items.length)}
        </Typography>
        <Typography color="text.secondary">{categoryDescription(items.map((x) => x.name))}</Typography>
      </Box>
      <ToolGrid tools={items} />
    </Stack>
  )
}

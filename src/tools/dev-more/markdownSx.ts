import { MONO } from '../../theme.ts'

/** Kiểu chữ cho khung xem trước Markdown (dùng màu theme nên hợp cả chế độ tối). */
export const MARKDOWN_SX = {
  overflowWrap: 'anywhere',
  lineHeight: 1.65,
  '& h1, & h2': { borderBottom: 1, borderColor: 'divider', pb: 0.5 },
  '& h1': { fontSize: '1.9rem', mt: 2.5, mb: 1.5 },
  '& h2': { fontSize: '1.5rem', mt: 2.5, mb: 1.25 },
  '& h3': { fontSize: '1.25rem', mt: 2, mb: 1 },
  '& a': { color: 'primary.main' },
  '& code': { fontFamily: MONO, fontSize: '0.875em', bgcolor: 'action.hover', px: 0.5, py: 0.25, borderRadius: 0.5 },
  '& pre': { bgcolor: 'action.hover', p: 1.5, borderRadius: 1, overflowX: 'auto' },
  '& pre code': { bgcolor: 'transparent', p: 0, fontSize: '0.875rem' },
  '& blockquote': { m: 0, my: 1.5, pl: 2, borderLeft: 4, borderColor: 'divider', color: 'text.secondary' },
  '& table': { borderCollapse: 'collapse', display: 'block', overflowX: 'auto', maxWidth: '100%' },
  '& th, & td': { border: 1, borderColor: 'divider', px: 1.5, py: 0.75 },
  '& th': { bgcolor: 'action.hover' },
  '& img': { maxWidth: '100%' },
  '& hr': { border: 0, borderTop: 1, borderColor: 'divider', my: 3 },
  '& li:has(> input[type="checkbox"])': { listStyle: 'none', ml: -2.5 },
  '& li > input[type="checkbox"]': { mr: 1, transform: 'scale(1.15)' },
} as const

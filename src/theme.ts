import { createTheme } from '@mui/material/styles'
import { isRtl } from './i18n/index.ts'

/**
 * Giao diện ưu tiên dễ nhìn: nền sáng ấm, chữ to và đậm nét, màu trầm, độ tương phản cao
 * (chữ chính ≥ 12:1, chữ phụ ≥ 7:1, màu nhấn ≥ 5.5:1 trên nền), vùng bấm tối thiểu 44px.
 */

/** Font đơn cách dùng cho mọi chỗ hiện mã, số liệu thô, giá trị để chép. */
export const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

/**
 * Chiều cao chung của mọi ô điều khiển — nút, ô nhập, ô chọn, nút bật/tắt — để khi đặt cạnh nhau
 * trên một hàng chúng luôn cao bằng nhau. Dùng rem để phóng theo nút "Cỡ chữ".
 */
export const CONTROL = { md: '3rem', sm: '2.5rem' } as const

/** Khoảng đệm bên trong của mọi khối có viền (Section, thẻ, form). */
export const PANEL_PADDING = { xs: 2, sm: 3 } as const

export const theme = createTheme({
  direction: isRtl() ? 'rtl' : 'ltr',
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    light: {
      palette: {
        primary: { main: '#1b5fa8', dark: '#134a86', light: '#4a86c5', contrastText: '#ffffff' },
        secondary: { main: '#9a4a06', contrastText: '#ffffff' },
        success: { main: '#256b2a' },
        warning: { main: '#9a5200' },
        error: { main: '#b3261e' },
        info: { main: '#1b5fa8' },
        background: { default: '#f6f3ec', paper: '#ffffff' },
        text: { primary: '#1b222c', secondary: '#454f5e', disabled: '#7b8491' },
        divider: 'rgba(27, 34, 44, 0.22)',
      },
    },
    dark: {
      palette: {
        primary: { main: '#93c0f5', dark: '#6ea5e6', light: '#b9d7fa', contrastText: '#0e1a2a' },
        secondary: { main: '#f2b872', contrastText: '#2a1a05' },
        background: { default: '#1b1e23', paper: '#24282e' },
        text: { primary: '#f2f4f6', secondary: '#c6ccd4', disabled: '#8c949e' },
        divider: 'rgba(255, 255, 255, 0.22)',
      },
    },
  },
  shape: { borderRadius: 10 },
  typography: {
    // MUI mặc định 14 → 16: mọi cỡ chữ (rem) to lên ~14%, chữ thường khoảng 18px
    fontSize: 16,
    fontFamily:
      '"Inter", "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif',
    // Tiêu đề trang co theo bề rộng màn hình để không chiếm 3 dòng trên điện thoại
    h4: { fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.25, fontSize: 'clamp(1.75rem, 1.35rem + 1.6vw, 2.25rem)' },
    h5: { fontWeight: 700, lineHeight: 1.3, fontSize: '1.5rem' },
    // Tiêu đề khối (Section)
    h6: { fontWeight: 700, lineHeight: 1.35, fontSize: '1.25rem' },
    subtitle1: { fontWeight: 600 },
    subtitle2: { fontWeight: 700, fontSize: '1.0625rem' },
    body1: { lineHeight: 1.6 },
    body2: { lineHeight: 1.55 },
    caption: { fontSize: '0.9375rem', lineHeight: 1.5 },
    button: { textTransform: 'none', fontWeight: 600, fontSize: '1rem' },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        // Nút không bị ô nhập bên cạnh ép hẹp (flexShrink 0) và giữ một dòng; chỉ khi nhãn dài hơn cả khung chứa —
        // hay gặp ở tiếng Nga, tiếng Pháp — thì chữ trong nút mới xuống dòng. Hàng nhiều nút phải có flexWrap.
        root: { minHeight: CONTROL.md, paddingInline: 18, paddingBlock: 6, maxWidth: '100%', flexShrink: 0, lineHeight: 1.25, textAlign: 'center' },
        sizeSmall: { minHeight: CONTROL.sm, paddingInline: 14, fontSize: '0.9375rem' },
        // "large" chỉ để nhấn mạnh (chữ to, rộng hơn) — vẫn cao bằng ô nhập để đứng cùng hàng
        sizeLarge: { minHeight: CONTROL.md, paddingInline: 28, fontSize: '1.125rem' },
        outlined: { borderWidth: 1.5 },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: { minWidth: CONTROL.md, minHeight: CONTROL.md, flexShrink: 0 },
        sizeSmall: { minWidth: CONTROL.sm, minHeight: CONTROL.sm },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: ({ theme }) => ({
          minHeight: CONTROL.md,
          padding: '0 16px',
          lineHeight: 1.25,
          whiteSpace: 'nowrap',
          flexShrink: 0,
          fontSize: '1rem',
          fontWeight: 600,
          color: theme.vars.palette.text.primary,
          borderColor: theme.vars.palette.divider,
          '&.Mui-selected': { fontWeight: 700 },
          // nhóm nút cuộn ngang được nên viền focus phải nằm bên trong, không bị cắt
          '&:focus-visible': { outlineOffset: -3 },
          // Nhóm fullWidth chia đều bề rộng: nút được phép co và xuống dòng
          '&.MuiToggleButton-fullWidth': { flexShrink: 1, minWidth: 0, whiteSpace: 'normal', paddingInline: 8 },
        }),
        sizeSmall: { minHeight: CONTROL.sm, padding: '0 12px', fontSize: '0.9375rem' },
      },
    },
    MuiToggleButtonGroup: {
      styleOverrides: {
        // Màn hình hẹp: nhóm nút cuộn ngang trong khung của nó thay vì tràn ra ngoài
        root: { maxWidth: '100%', minWidth: 0, overflowX: 'auto', scrollbarWidth: 'thin' },
        vertical: { overflowX: 'visible' },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          // Ô một dòng (kể cả Select) cao đúng bằng nút
          '&:not(.MuiInputBase-multiline) .MuiOutlinedInput-input': {
            height: CONTROL.md,
            paddingBlock: 0,
            boxSizing: 'border-box',
          },
          '&.MuiInputBase-sizeSmall:not(.MuiInputBase-multiline) .MuiOutlinedInput-input': { height: CONTROL.sm },
          '& .MuiSelect-select.MuiOutlinedInput-input': { minHeight: 0, lineHeight: CONTROL.md },
          '&.MuiInputBase-sizeSmall .MuiSelect-select.MuiOutlinedInput-input': { lineHeight: CONTROL.sm },
        },
        notchedOutline: ({ theme }) => ({ borderColor: theme.vars.palette.text.disabled }),
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          // Nhãn chưa thu nhỏ nằm giữa ô theo chiều cao mới
          '&.MuiInputLabel-outlined:not(.MuiInputLabel-shrink)': { transform: 'translate(14px, 0.68rem) scale(1)' },
          '&.MuiInputLabel-outlined.MuiInputLabel-sizeSmall:not(.MuiInputLabel-shrink)': {
            transform: 'translate(14px, 0.43rem) scale(1)',
          },
        },
      },
    },
    MuiAutocomplete: {
      styleOverrides: {
        root: {
          // Một lựa chọn: cao đúng bằng ô nhập thường
          '& .MuiOutlinedInput-root, & .MuiOutlinedInput-root.MuiInputBase-sizeSmall': { paddingTop: 0, paddingBottom: 0 },
          '& .MuiOutlinedInput-root .MuiAutocomplete-input, & .MuiOutlinedInput-root.MuiInputBase-sizeSmall .MuiAutocomplete-input': {
            paddingBlock: 0,
          },
          // Nhiều lựa chọn (có chip): chừa đệm trên dưới để chip xuống dòng không đè lên nhãn
          '& .MuiOutlinedInput-root:has(.MuiAutocomplete-tag)': { paddingTop: 8, paddingBottom: 6 },
          '& .MuiOutlinedInput-root:has(.MuiAutocomplete-tag) .MuiAutocomplete-input': { height: `calc(${CONTROL.md} - 14px)` },
        },
      },
    },
    MuiSlider: {
      styleOverrides: {
        // Nhãn mốc dài (bản dịch) xuống dòng trong bề rộng giới hạn thay vì chìa ra ngoài mép
        markLabel: { whiteSpace: 'normal', maxWidth: '5.5rem', textAlign: 'center', lineHeight: 1.2, fontSize: '0.875rem' },
      },
    },
    MuiPaper: {
      styleOverrides: {
        outlined: ({ theme }) => ({ borderColor: theme.vars.palette.divider }),
      },
    },
    MuiTooltip: {
      styleOverrides: { tooltip: { fontSize: '0.9375rem', padding: '8px 12px' } },
    },
    MuiChip: {
      styleOverrides: { root: { fontSize: '0.9375rem', fontWeight: 600 }, sizeSmall: { height: 28 } },
    },
    MuiAlert: {
      styleOverrides: { root: { fontSize: '1rem', alignItems: 'center' } },
    },
    MuiFormHelperText: {
      styleOverrides: { root: { fontSize: '0.9375rem' } },
    },
    MuiTableCell: {
      styleOverrides: { root: { fontSize: '1rem' } },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: ({ theme }) => ({
          minHeight: 44,
          // Mục đang chọn: nền xanh nhạt + vạch đậm bên trái, không chỉ dựa vào màu xám
          '&.Mui-selected, &.Mui-selected:hover': {
            backgroundColor: `rgba(${theme.vars.palette.primary.mainChannel} / 0.14)`,
            boxShadow: `inset 4px 0 0 ${theme.vars.palette.primary.main}`,
            '& .MuiListItemText-primary': { fontWeight: 700 },
          },
        }),
      },
    },
    MuiLink: {
      defaultProps: { underline: 'always' },
    },
    MuiCssBaseline: {
      styleOverrides: (theme) => ({
        // Viền focus rõ ràng cho người dùng bàn phím
        ':focus-visible': { outline: `3px solid ${theme.vars.palette.primary.main}`, outlineOffset: 2 },
        // Mã nguồn và dữ liệu thô luôn đọc trái-qua-phải, kể cả khi giao diện là tiếng Ả Rập
        'pre, code, kbd, samp': { fontFamily: MONO, direction: 'ltr', unicodeBidi: 'isolate' },
        'pre, textarea': { textAlign: 'start' },
      }),
    },
  },
})

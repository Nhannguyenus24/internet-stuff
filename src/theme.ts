import { createTheme } from '@mui/material/styles'

/**
 * Giao diện ưu tiên dễ nhìn: nền sáng ấm, chữ to và đậm nét, màu trầm, độ tương phản cao
 * (chữ chính ≥ 12:1, chữ phụ ≥ 7:1, màu nhấn ≥ 5.5:1 trên nền), vùng bấm tối thiểu 44px.
 */
export const theme = createTheme({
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
    h4: { fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.25 },
    h5: { fontWeight: 700, lineHeight: 1.3 },
    h6: { fontWeight: 700, lineHeight: 1.35 },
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
        root: { minHeight: 44, paddingInline: 18 },
        sizeSmall: { minHeight: 38, paddingInline: 14, fontSize: '0.9375rem' },
        sizeLarge: { minHeight: 52, paddingInline: 26, fontSize: '1.125rem' },
        outlined: { borderWidth: 1.5 },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: { minWidth: 44, minHeight: 44 },
        sizeSmall: { minWidth: 38, minHeight: 38 },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: ({ theme }) => ({
          minHeight: 46,
          fontSize: '1rem',
          fontWeight: 600,
          color: theme.vars.palette.text.primary,
          borderColor: theme.vars.palette.divider,
          '&.Mui-selected': { fontWeight: 700 },
        }),
        sizeSmall: { minHeight: 42, fontSize: '0.9375rem' },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        notchedOutline: ({ theme }) => ({ borderColor: theme.vars.palette.text.disabled }),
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
      }),
    },
  },
})

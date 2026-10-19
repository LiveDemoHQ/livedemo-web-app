const baseColors = {
  primaryColor: '#1070ff',
  primaryColorDarker: '#1060cd',
  secondaryColor: '#42e6ec',
  thirdColor: '#252424',
  fourthColor: '#c2c2c2',
  fifthColor: '#1E1F44',
  sixthColor: '#111827',
  secondaryColorDarker: '#3525d3',
}

// Graphite + Copper: neutral surfaces, one accent used sparingly (~10% of the UI).
const graphite = {
  canvas: '#0e0f14',
  surface1: '#15171e',
  surface2: '#1c1f28',
  surface3: '#242836',
  borderSubtle: '#2a2e3b',
  borderStrong: '#3a3f50',
  textPrimary: '#eceef4',
  textSecondary: '#a0a6b8',
  textMuted: '#6b7185',
  accent: '#e08a4f',
  accentButton: '#a85a2a',
  accentHover: '#bd6a36',
  accentText: '#f0b183',
  accentSoft: 'rgba(224, 138, 79, 0.14)',
  success: '#34d399',
  warning: '#fbbf24',
  danger: '#f87171',
  toggleOffKnob: '#c9ccd6',
}

const mobbinColors = {
  'ld-background': graphite.surface1,
  'ld-surface': graphite.surface2,
  'ld-text': graphite.textPrimary,
  'ld-text-muted': graphite.textSecondary,
  'ld-spinner': graphite.textPrimary,
  'ld-border': graphite.borderSubtle,
  'ld-border-card': graphite.borderSubtle,
  'ld-frame': graphite.accentHover,
  'ld-dot': graphite.surface3,
  'ld-toast': graphite.surface3,
  'ld-icon': graphite.textSecondary,
  // Solid fills (primary CTA). "darker" is the hover shade, which is lighter on dark chrome.
  'ld-primary': graphite.accentButton,
  'ld-primary-darker': graphite.accentHover,
  // Link / active-label accent.
  'ld-primary-accent': graphite.accentText,
  'ld-primary-accent-darker': graphite.accent,
  'ld-step-shadow': `0 0 0 2px ${graphite.accent}, 0 4px 14px rgba(0, 0, 0, 0.35)`,
  'ld-icon-invert': '1',
}

// antd derives shades from concrete hex values, so it gets the raw palette rather than CSS vars.
export const antdDarkTheme = {
  token: {
    colorPrimaryHover: graphite.accentHover,
    colorLink: graphite.accentText,
    colorBgLayout: graphite.canvas,
    colorBgContainer: graphite.surface2,
    colorBgElevated: graphite.surface3,
    colorBorder: graphite.borderSubtle,
    colorBorderSecondary: graphite.borderSubtle,
    colorText: graphite.textPrimary,
    colorTextSecondary: graphite.textSecondary,
    colorTextTertiary: graphite.textMuted,
    colorTextDisabled: graphite.textMuted,
    colorSuccess: graphite.success,
    colorWarning: graphite.warning,
    colorError: graphite.danger,
    controlOutline: graphite.accentSoft,
    controlItemBgHover: graphite.surface3,
    controlItemBgActive: graphite.accentSoft
  },
  components: {
    Switch: {
      colorPrimary: graphite.accent,
      colorPrimaryHover: graphite.accentText,
      colorTextQuaternary: graphite.borderStrong,
      colorTextTertiary: graphite.borderStrong,
      handleBg: graphite.toggleOffKnob
    },
    Radio: {
      colorPrimary: graphite.accent,
      algorithm: true
    },
    Slider: {
      handleColor: graphite.accent,
      handleActiveColor: graphite.accentText,
      trackBg: graphite.accent,
      trackHoverBg: graphite.accentText,
      railBg: graphite.borderStrong,
      railHoverBg: graphite.borderStrong
    },
    Tabs: {
      itemColor: graphite.textSecondary,
      itemHoverColor: graphite.textPrimary,
      itemSelectedColor: graphite.accentText,
      itemActiveColor: graphite.accentText,
      inkBarColor: graphite.accent
    },
    Button: {
      defaultBg: graphite.surface2,
      defaultBorderColor: graphite.borderSubtle,
      defaultColor: graphite.textPrimary,
      defaultHoverBg: graphite.surface3,
      defaultHoverBorderColor: graphite.borderStrong,
      defaultHoverColor: graphite.textPrimary
    },
    Input: {
      hoverBorderColor: graphite.borderStrong,
      activeBorderColor: graphite.borderStrong,
      activeShadow: `0 0 0 3px ${graphite.accentSoft}`
    }
  }
}

// null = light mode: no variables set, every themable export falls back.
export const THEMES = {
  light: null,
  mobbin: mobbinColors,
}

export const THEME_LABELS = {
  light: 'Light',
  mobbin: 'Dark',
}

const themable = (name, lightValue) => `var(--${name}, ${lightValue})`

export const primaryAlpha = (pct) =>
  `color-mix(in srgb, ${themable('ld-primary', baseColors.primaryColor)} ${pct}%, transparent)`

export const accentAlpha = (pct) =>
  `color-mix(in srgb, ${themable('ld-primary-accent', baseColors.primaryColor)} ${pct}%, transparent)`

const THEME_STORAGE_KEY = 'livedemo-dark-theme'
export const THEME_CHANGE_EVENT = 'livedemo-theme-change'

// Removed themes and the old boolean dark flag all resolve to mobbin.
const LEGACY_DARK = new Set(['1', 'dark', 'midnight', 'graphite', 'slate', 'forest', 'oled'])

export function getTheme() {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    if (stored && LEGACY_DARK.has(stored)) return 'mobbin'
    return THEMES[stored] !== undefined ? stored : 'light'
  } catch (e) {
    return 'light'
  }
}

export function isDarkTheme() {
  return getTheme() !== 'light'
}

export function getThemePrimary() {
  const colors = THEMES[getTheme()]
  return (colors && colors['ld-primary']) || baseColors.primaryColor
}

export function setTheme(name) {
  const theme = THEMES[name] !== undefined ? name : 'light'
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch (e) {
    // localStorage unavailable (e.g. sandboxed iframe) - theme just won't persist
  }
  applyTheme(theme)
  window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: { theme, dark: theme !== 'light' } }))
}

export function setDarkTheme(enabled) {
  setTheme(enabled ? 'mobbin' : 'light')
}

function applyTheme(name) {
  const style = document.documentElement.style
  const colors = THEMES[name]
  Object.keys(mobbinColors).forEach((key) => {
    if (colors) {
      style.setProperty(`--${key}`, colors[key])
    } else {
      style.removeProperty(`--${key}`)
    }
  })
  style.colorScheme = colors ? 'dark' : 'light'
}

if (typeof document !== 'undefined') {
  const initial = getTheme()
  if (initial !== 'light') applyTheme(initial)
}

export const stepSelectionShadow = themable(
  'ld-step-shadow',
  '0 0 0 2px #1070ff, 0 2px 10px rgba(16, 112, 255, 0.14)'
)

export const selectedRingCss = `
  background: var(--ld-surface, #ffffff);
  padding: 8px;
  box-shadow: ${stepSelectionShadow};
  --ld-border: ${themable('ld-primary', '#1070ff')};
`

export function isScreenStepSelected(currentStepIndex, calculatedStepIndex, stepCount) {
  const span = Math.max((stepCount ?? 0) - 1, 0)
  return currentStepIndex >= calculatedStepIndex && currentStepIndex <= calculatedStepIndex + span
}

export const selectedHeaderRingCss = `
  box-shadow: ${stepSelectionShadow};
  border-color: ${themable('ld-primary', '#1070ff')};
`

export default {
  App: {
    HomePage: {
      buttonInactive: baseColors.primaryColor,
      buttonActive: 'black',
      buttonText: '#c2c2c2',
      innerColon: baseColors.fourthColor,
      formBackground: themable('ld-surface', 'white'),
      inputText: themable('ld-text', baseColors.thirdColor),
      background: baseColors.secondaryColor,
    },
    ActivityPage: {
      stripesColor: '#076187',
    },
    sidebarColor: themable('ld-background', '#FFFFFF'),
    spinnerColor: themable('ld-spinner', '#2c2c2c'),
  },
  baseColors: baseColors,
  darkColors: mobbinColors,
  buttonInactive: baseColors.fourthColor,
  buttonActive: baseColors.secondaryColor,
  formBackground: baseColors.primaryColor,
  inputText: baseColors.fourthColor,
  background: baseColors.secondaryColor,
  primaryColor: themable('ld-primary', baseColors.primaryColor),
  primaryColorDarker: themable('ld-primary-darker', baseColors.primaryColorDarker),
  primaryAccentColor: themable('ld-primary-accent', baseColors.primaryColor),
  primaryAccentColorDarker: themable('ld-primary-accent-darker', baseColors.primaryColorDarker),
  secondaryColor: baseColors.secondaryColor,
  thirdColor: themable('ld-text', baseColors.thirdColor),
  fourthColor: baseColors.fourthColor,
  fifthColor: baseColors.fifthColor,
  surfaceColor: themable('ld-surface', 'white'),
  toastBackground: themable('ld-toast', '#111'),
  borderColor: themable('ld-border', 'black'),
  cardBorderColor: themable('ld-border-card', '#1070ff'),
  iconColor: themable('ld-icon', baseColors.primaryColor),
  iconInvertFilter: 'invert(var(--ld-icon-invert, 0))',
  primaryText: themable('ld-text', '#1d1d1d'),
  secondaryText: themable('ld-text-muted', '#333'),
  thirdText: themable('ld-text-muted', 'rgba(37.994, 36.843, 36.843, 1)'),
  fontFamily: "'Roboto Mono', -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Oxygen,Ubuntu,Cantarell,Fira Sans,Droid Sans,Helvetica Neue,sans-serif",
  fontFamilyOnest: "'Onest', -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Oxygen,Ubuntu,Cantarell,Fira Sans,Droid Sans,Helvetica Neue,sans-serif",
  fontFamilyRobotoMono: "Roboto Mono, system-ui, sans-serif",
}

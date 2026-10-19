// Agent stage themes as CSS custom properties, set on the stage root.
// 'light' sets none: every var() in the stage components falls back to the light value.
// The *-blur themes also switch the stage to the glass layout (see isGlassTheme).
const glassLayout = {
  '--ld-stage-pad': '12px',
  '--ld-stage-gap': '10px',
  '--ld-stage-radius': '18px',
  '--ld-stage-backdrop': 'blur(30px)',
  '--ld-panel-radius': '8px',
  '--ld-panel-border': 'none',
  '--ld-bubble-radius': '16px 16px 5px 16px',
  '--ld-chip-radius': '14px',
  '--ld-msg-size': '14px',
  '--ld-msg-lh': '1.5',
  '--ld-player-bg': 'transparent',
  '--ld-frame-radius': '8px',
}

const darkInk = {
  '--ld-fg': 'rgba(255, 255, 255, 0.96)',
  '--ld-fg-muted': 'rgba(255, 255, 255, 0.72)',
  '--ld-fg-faint': 'rgba(255, 255, 255, 0.6)',
  '--ld-placeholder': 'rgba(255, 255, 255, 0.60)',
  '--ld-divider': 'rgba(255, 255, 255, 0.08)',
  '--ld-hover-bg': 'rgba(255, 255, 255, 0.06)',
  '--ld-bubble-bg': 'rgba(255, 255, 255, 0.10)',
  '--ld-chip-bg': 'rgba(255, 255, 255, 0.10)',
  '--ld-chip-border': 'rgba(255, 255, 255, 0.12)',
  '--ld-ptt-bg': 'rgba(255, 255, 255, 0.10)',
  '--ld-listen-bg': 'rgba(232, 94, 88, 0.18)',
  '--ld-listen-fg': '#F08C86',
  '--ld-input-border': 'rgba(255, 255, 255, 0.10)',
  '--ld-send-bg': '#FBFAF6',
  '--ld-send-fg': '#14120E',
  '--ld-btn-bg': 'rgba(255, 255, 255, 0.12)',
  '--ld-btn-hover-bg': 'rgba(255, 255, 255, 0.17)',
  '--ld-btn-border': 'rgba(255, 255, 255, 0.14)',
  '--ld-btn-fg': '#ffffff',
}

// ponytail: an iframed player cannot blur the host page behind it, so glass themes
// paint the tint over a fixed base color. Make --ld-stage-bg transparent if the
// stage is ever mounted directly over host content.
export const AGENT_THEMES = {
  light: {},
  dark: {
    ...darkInk,
    '--ld-stage-bg': '#212121',
    '--ld-panel-bg': '#181818',
    '--ld-panel-border': '1px solid rgba(255, 255, 255, 0.08)',
    '--ld-player-bg': '#212121',
    '--ld-input-bg': '#2a2a2a',
  },
  'dark-blur': {
    ...darkInk,
    ...glassLayout,
    '--ld-stage-bg': 'linear-gradient(rgba(33, 33, 33, 0.6), rgba(33, 33, 33, 0.6)), #111318',
    '--ld-stage-border': '1px solid rgba(255, 255, 255, 0.12)',
    '--ld-stage-shadow': '0 24px 70px rgba(0, 0, 0, 0.38)',
    '--ld-panel-bg': 'rgba(0, 0, 0, 0.3)',
    '--ld-text-shadow': '0 1px 2px rgba(0, 0, 0, 0.38)',
    '--ld-fg-faint': 'rgba(255, 255, 255, 0.55)',
    '--ld-input-bg': 'rgba(33, 33, 33, 0.6)',
    '--ld-input-shadow': '0 2px 4px rgba(0, 0, 0, 0.12), 0 12px 32px rgba(0, 0, 0, 0.28)',
    '--ld-send-shadow': 'inset 0 1px 0 rgba(255, 255, 255, 0.1), inset 0 -1px 0 rgba(0, 0, 0, 0.3), 0 4px 10px rgba(0, 0, 0, 0.25)',
    '--ld-frame-bg': 'rgba(18, 18, 18, 0.50)',
    '--ld-frame-border': '1px solid rgba(255, 255, 255, 0.08)',
  },
  'light-blur': {
    ...glassLayout,
    '--ld-fg': 'rgba(20, 18, 14, 0.92)',
    '--ld-fg-muted': 'rgba(20, 18, 14, 0.70)',
    '--ld-fg-faint': 'rgba(20, 18, 14, 0.58)',
    '--ld-placeholder': 'rgba(20, 18, 14, 0.58)',
    '--ld-divider': 'rgba(0, 0, 0, 0.06)',
    '--ld-hover-bg': 'rgba(0, 0, 0, 0.05)',
    '--ld-bubble-bg': 'rgba(0, 0, 0, 0.06)',
    '--ld-chip-bg': 'rgba(0, 0, 0, 0.06)',
    '--ld-chip-border': 'rgba(0, 0, 0, 0.08)',
    '--ld-ptt-bg': 'rgba(255, 255, 255, 0.55)',
    '--ld-listen-bg': 'rgba(232, 94, 88, 0.14)',
    '--ld-listen-fg': '#D2453F',
    '--ld-stage-bg': 'linear-gradient(rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0.6)), #e7e9ee',
    '--ld-stage-border': '1px solid rgba(0, 0, 0, 0.08)',
    '--ld-stage-shadow': '0 24px 70px rgba(0, 0, 0, 0.14)',
    '--ld-panel-bg': 'rgba(255, 255, 255, 0.45)',
    '--ld-input-bg': 'rgba(255, 255, 255, 0.7)',
    '--ld-input-border': 'rgba(0, 0, 0, 0.08)',
    '--ld-input-shadow': '0 2px 4px rgba(0, 0, 0, 0.04), 0 12px 32px rgba(0, 0, 0, 0.08)',
    '--ld-send-bg': '#14120E',
    '--ld-send-fg': '#FBFAF6',
    '--ld-send-shadow': 'inset 0 1px 0 rgba(255, 255, 255, 0.1), inset 0 -1px 0 rgba(0, 0, 0, 0.3), 0 4px 10px rgba(0, 0, 0, 0.15)',
    '--ld-frame-bg': 'rgba(255, 255, 255, 0.5)',
    '--ld-frame-border': '1px solid rgba(0, 0, 0, 0.06)',
    '--ld-btn-bg': 'rgba(255, 255, 255, 0.6)',
    '--ld-btn-hover-bg': 'rgba(255, 255, 255, 0.85)',
    '--ld-btn-border': 'rgba(0, 0, 0, 0.08)',
    '--ld-btn-fg': 'rgba(20, 18, 14, 0.92)',
  },
}

export function isGlassTheme(theme) {
  return theme === 'dark-blur' || theme === 'light-blur'
}

export const AGENT_THEME_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'dark-blur', label: 'Dark blur' },
  { value: 'light-blur', label: 'Light blur' },
]

import { Platform } from 'react-native'

/** Same palette as the website: one warm neutral for text, marigold only for the logo, dots, the timer and focus. */
export const colors = {
  bg: '#0b0b0a',
  bg2: '#141312',
  bg3: '#1e1d1c',
  text: '#f1f0ed',
  text2: '#b7b5b1',
  text3: '#898783',
  text4: '#5f5d5a',
  accent: '#fdbc44',
  line: 'rgba(241, 240, 237, 0.09)',
  lineStrong: 'rgba(241, 240, 237, 0.16)',
  fill: 'rgba(241, 240, 237, 0.035)',
  fill2: 'rgba(241, 240, 237, 0.07)',
  onLight: '#0b0b0a',
}

export const radius = { xl: 26, lg: 20, md: 14, sm: 10, pill: 999 }

export const mono = Platform.select({ android: 'monospace', default: 'Menlo' })

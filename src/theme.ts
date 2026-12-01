import { createTheme } from '@mui/material/styles'

// Location colours. Occupied is a dark red with white text and free is a light
// green with dark text, so the two also differ in lightness. Red/green alone is
// not separable for colour-blind users; every cell also carries a text label.
export const cellColors = {
  free: { bg: '#a5d6a7', border: '#2e7d32', text: '#0b3d10' },
  occupied: { bg: '#c62828', border: '#8e0000', text: '#ffffff' },
  transfer: { bg: '#37474f', border: '#102027', text: '#ffffff' },
}

// Chart series use the same meaning as the map.
export const chartColors = { occupied: '#c62828', free: '#81c784' }

export const theme = createTheme({
  palette: { primary: { main: '#1565c0' }, background: { default: '#f5f6f8' } },
  shape: { borderRadius: 8 },
})

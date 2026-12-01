import { Box, Stack, Typography } from '@mui/material'
import { cellColors } from '../theme'

const ITEMS = [
  { key: 'free', label: 'Free storage', dashed: false },
  { key: 'occupied', label: 'Occupied storage', dashed: false },
  { key: 'transfer', label: 'A1 transfer point', dashed: true },
] as const

export function Legend() {
  return (
    <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 2 }} aria-label="Legend" data-testid="legend">
      {ITEMS.map((item) => (
        <Stack key={item.key} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Box
            sx={{
              width: 18,
              height: 18,
              borderRadius: 0.5,
              bgcolor: cellColors[item.key].bg,
              border: `2px ${item.dashed ? 'dashed' : 'solid'} ${cellColors[item.key].border}`,
            }}
          />
          <Typography variant="body2">{item.label}</Typography>
        </Stack>
      ))}
    </Stack>
  )
}

import { Box, Typography } from '@mui/material'
import type { Cell } from '../types'
import { LocationCell } from './LocationCell'

const COLUMNS = ['A', 'B', 'C', 'D', 'E']
const ROWS = [1, 2, 3, 4, 5]

interface Props {
  cells: Cell[]
  selectedCode: string | null
  onSelect: (code: string) => void
}

/** 5x5 CSS grid with column letters on top and row numbers on the left. */
export function WarehouseGrid({ cells, selectedCode, onSelect }: Props) {
  const byCode = new Map(cells.map((c) => [c.code, c]))
  const header = { textAlign: 'center', fontWeight: 600, color: 'text.secondary', fontSize: '0.85rem' } as const

  return (
    <Box
      role="group"
      aria-label="Warehouse floor"
      sx={{
        display: 'grid',
        gridTemplateColumns: '1.25rem repeat(5, minmax(0, 1fr))',
        gap: { xs: 0.75, sm: 1 },
        width: '100%',
        maxWidth: 560,
        alignItems: 'center',
      }}
    >
      <span />
      {COLUMNS.map((col) => (
        <Typography key={col} sx={header}>
          {col}
        </Typography>
      ))}
      {ROWS.map((row) => (
        <Box key={row} sx={{ display: 'contents' }}>
          <Typography sx={header}>{row}</Typography>
          {COLUMNS.map((col) => {
            const cell = byCode.get(`${col}${row}`)
            if (!cell) return <span key={col} />
            return (
              <LocationCell key={col} cell={cell} selected={cell.code === selectedCode} onSelect={onSelect} />
            )
          })}
        </Box>
      ))}
    </Box>
  )
}

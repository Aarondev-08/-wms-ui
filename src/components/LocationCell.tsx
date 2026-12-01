import { Box, ButtonBase, Typography } from '@mui/material'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined'
import InventoryIcon from '@mui/icons-material/Inventory2'
import SwapVertIcon from '@mui/icons-material/SwapVert'
import { cellColors } from '../theme'
import type { Cell } from '../types'

type CellState = 'free' | 'occupied' | 'transfer'

function stateOf(cell: Cell): CellState {
  if (cell.kind === 'transfer') return 'transfer'
  return cell.pallet ? 'occupied' : 'free'
}

const LABELS: Record<CellState, string> = { free: 'Free', occupied: 'Occupied', transfer: 'Transfer' }
const ICONS: Record<CellState, React.ReactNode> = {
  free: <CheckCircleOutlineIcon fontSize="inherit" />,
  occupied: <InventoryIcon fontSize="inherit" />,
  transfer: <SwapVertIcon fontSize="inherit" />,
}

interface Props {
  cell: Cell
  selected: boolean
  onSelect: (code: string) => void
}

export function LocationCell({ cell, selected, onSelect }: Props) {
  const state = stateOf(cell)
  const colors = cellColors[state]
  const ariaLabel =
    state === 'transfer'
      ? `${cell.code}, transfer point`
      : state === 'occupied'
        ? `${cell.code}, occupied by pallet ${cell.pallet?.pallet_number}`
        : `${cell.code}, free`

  return (
    <ButtonBase
      data-testid={`cell-${cell.code}`}
      data-state={state}
      aria-label={ariaLabel}
      aria-pressed={selected}
      disabled={state === 'transfer'}
      onClick={() => onSelect(cell.code)}
      sx={{
        aspectRatio: '1',
        width: '100%',
        minWidth: 0,
        borderRadius: 1,
        bgcolor: colors.bg,
        color: colors.text,
        border: `2px ${state === 'transfer' ? 'dashed' : 'solid'} ${colors.border}`,
        outline: selected ? '3px solid #ffb300' : 'none',
        outlineOffset: 2,
        flexDirection: 'column',
        justifyContent: 'center',
        p: 0.5,
        overflow: 'hidden',
        '&.Mui-disabled': { color: colors.text }, // keep A1 readable
        '&:hover': { filter: state === 'transfer' ? 'none' : 'brightness(0.93)' },
      }}
    >
      <Typography sx={{ fontWeight: 700, fontSize: { xs: '0.8rem', sm: '1rem' }, lineHeight: 1.1 }}>
        {cell.code}
      </Typography>
      <Box sx={{ fontSize: { xs: '1rem', sm: '1.4rem' }, display: 'flex', my: { xs: 0, sm: 0.25 } }} aria-hidden>
        {ICONS[state]}
      </Box>
      <Typography sx={{ fontSize: { xs: '0.6rem', sm: '0.75rem' }, lineHeight: 1.1, fontWeight: 600 }}>
        {LABELS[state]}
      </Typography>
      {cell.pallet && (
        <Typography
          sx={{
            fontSize: { xs: '0.55rem', sm: '0.7rem' },
            lineHeight: 1.1,
            maxWidth: '100%',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {cell.pallet.pallet_number}
        </Typography>
      )}
    </ButtonBase>
  )
}

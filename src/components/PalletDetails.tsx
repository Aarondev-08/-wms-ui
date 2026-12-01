import { Box, Button, IconButton, Stack, Typography } from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import { formatDateTime } from '../format'
import type { Cell } from '../types'

interface Props {
  cell: Cell
  canOperate: boolean
  onUnload: () => void
  onLoadHere: () => void
  onClose: () => void
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body1" sx={{ wordBreak: 'break-word' }}>
        {value}
      </Typography>
    </Box>
  )
}

/** Contents of the details panel (side panel on desktop, bottom sheet on mobile). */
export function PalletDetails({ cell, canOperate, onUnload, onLoadHere, onClose }: Props) {
  const pallet = cell.pallet

  return (
    <Box data-testid="pallet-details" sx={{ p: 2 }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Typography variant="h6">Location {cell.code}</Typography>
        <IconButton aria-label="Close details" onClick={onClose} size="small">
          <CloseIcon />
        </IconButton>
      </Stack>

      {!pallet ? (
        <Stack spacing={2}>
          <Typography color="text.secondary">This storage location is free.</Typography>
          {canOperate && (
            <Button variant="contained" onClick={onLoadHere}>
              Load a pallet here
            </Button>
          )}
        </Stack>
      ) : (
        <Stack spacing={1.5}>
          <Field label="Pallet number" value={pallet.pallet_number} />
          <Field label="Barcode" value={pallet.barcode} />
          <Field label="Product" value={pallet.product_name} />
          <Field label="Quantity" value={pallet.quantity} />
          <Field label="Loaded by" value={pallet.loaded_by} />
          <Field label="Loaded at" value={formatDateTime(pallet.loaded_at)} />
          {canOperate && (
            <Button variant="contained" color="error" onClick={onUnload} data-testid="unload-button">
              Unload to A1
            </Button>
          )}
        </Stack>
      )}
    </Box>
  )
}

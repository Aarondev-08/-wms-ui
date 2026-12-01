import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import type { Pallet } from '../types'

interface Props {
  pallet: Pallet
  pending: boolean
  error: string | null
  onCancel: () => void
  onConfirm: () => void
}

/** Unloading removes the pallet from stock, so ask first and name exactly what will move. */
export function ConfirmUnloadDialog({ pallet, pending, error, onCancel, onConfirm }: Props) {
  return (
    <Dialog open onClose={onCancel}>
      <DialogTitle>Unload {pallet.location}?</DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} data-testid="unload-error">
            {error}
          </Alert>
        )}
        <DialogContentText>
          The shuttle will return pallet <strong>{pallet.pallet_number}</strong> ({pallet.product_name}) from{' '}
          <strong>{pallet.location}</strong> to A1, and it will leave warehouse stock.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button color="error" variant="contained" onClick={onConfirm} disabled={pending} data-testid="unload-confirm">
          {pending ? 'Unloading…' : 'Unload'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

import { useState } from 'react'
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material'
import { ApiError } from '../api/client'
import { useLoad } from '../api/queries'
import type { Pallet } from '../types'

interface Props {
  freeCodes: string[]
  initialDestination?: string
  onClose: () => void
  onLoaded: (pallet: Pallet) => void
}

type Field = 'pallet_number' | 'barcode' | 'product_name' | 'quantity' | 'destination'
type Errors = Partial<Record<Field, string>>

// Mirrors the backend rules (DESIGN.md section 6) for fast feedback. The API re-checks everything.
function validate(values: Record<Field, string>): Errors {
  const errors: Errors = {}
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(values.pallet_number.trim()))
    errors.pallet_number = 'Use 1-32 characters: letters, digits, "-" or "_".'
  if (!/^[A-Za-z0-9]{4,64}$/.test(values.barcode.trim())) errors.barcode = 'Use 4-64 letters and digits only.'
  if (values.product_name.trim().length < 1 || values.product_name.trim().length > 100)
    errors.product_name = 'Enter a product name (up to 100 characters).'
  const qty = Number(values.quantity)
  if (!Number.isInteger(qty) || qty < 1 || qty > 100000) errors.quantity = 'Enter a whole number from 1 to 100000.'
  if (!values.destination) errors.destination = 'Choose a free storage location.'
  return errors
}

export function LoadDialog({ freeCodes, initialDestination, onClose, onLoaded }: Props) {
  const load = useLoad()
  const [values, setValues] = useState<Record<Field, string>>({
    pallet_number: '',
    barcode: '',
    product_name: '',
    quantity: '',
    destination: initialDestination ?? '',
  })
  const [errors, setErrors] = useState<Errors>({})
  const [formError, setFormError] = useState<string | null>(null)

  // Keep the chosen destination in the list even if a poll just marked it taken,
  // so the user sees the server's 409 message instead of a silently cleared field.
  const options = values.destination && !freeCodes.includes(values.destination)
    ? [values.destination, ...freeCodes]
    : freeCodes

  function set(field: Field, value: string) {
    setValues((v) => ({ ...v, [field]: value }))
    setErrors((e) => ({ ...e, [field]: undefined }))
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setFormError(null)
    const clientErrors = validate(values)
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length > 0) return

    load.mutate(
      {
        pallet_number: values.pallet_number.trim(),
        barcode: values.barcode.trim(),
        product_name: values.product_name.trim(),
        quantity: Number(values.quantity),
        destination: values.destination,
      },
      {
        onSuccess: (pallet) => onLoaded(pallet),
        onError: (error) => {
          // Keep the dialog open with the entered values and explain what happened.
          if (error instanceof ApiError && Object.keys(error.fieldErrors).length > 0) {
            const serverErrors: Errors = {}
            for (const [field, messages] of Object.entries(error.fieldErrors)) {
              if (field in values) serverErrors[field as Field] = messages[0]
            }
            setErrors(serverErrors)
            if (Object.keys(serverErrors).length === 0) setFormError(error.detail)
          } else {
            setFormError(error instanceof ApiError ? error.detail : 'Load failed. Please try again.')
          }
        },
      },
    )
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle>Load pallet</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {formError && (
              <Alert severity="error" data-testid="load-error">
                {formError}
              </Alert>
            )}
            <TextField
              label="Pallet number"
              value={values.pallet_number}
              onChange={(e) => set('pallet_number', e.target.value)}
              error={!!errors.pallet_number}
              helperText={errors.pallet_number}
              required
              autoFocus
            />
            <TextField
              label="Barcode"
              value={values.barcode}
              onChange={(e) => set('barcode', e.target.value)}
              error={!!errors.barcode}
              helperText={errors.barcode}
              required
            />
            <TextField
              label="Product name"
              value={values.product_name}
              onChange={(e) => set('product_name', e.target.value)}
              error={!!errors.product_name}
              helperText={errors.product_name}
              required
            />
            <TextField
              label="Quantity"
              type="number"
              value={values.quantity}
              onChange={(e) => set('quantity', e.target.value)}
              error={!!errors.quantity}
              helperText={errors.quantity}
              required
              slotProps={{ htmlInput: { min: 1, max: 100000, step: 1 } }}
            />
            <TextField
              select
              label="Destination"
              value={values.destination}
              onChange={(e) => set('destination', e.target.value)}
              error={!!errors.destination}
              helperText={errors.destination ?? `${freeCodes.length} free locations`}
              required
              slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
            >
              <option value="">Choose…</option>
              {options.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={load.isPending} data-testid="load-submit">
            {load.isPending ? 'Loading…' : 'Load'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

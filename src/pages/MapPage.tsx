import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Drawer,
  Paper,
  Snackbar,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import AddBoxIcon from '@mui/icons-material/AddBox'
import { useLocation } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useMap, useUnload } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import { ConfirmUnloadDialog } from '../components/ConfirmUnloadDialog'
import { Legend } from '../components/Legend'
import { LoadDialog } from '../components/LoadDialog'
import { PalletDetails } from '../components/PalletDetails'
import { WarehouseGrid } from '../components/WarehouseGrid'

export function MapPage() {
  const { hasRole } = useAuth()
  const theme = useTheme()
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'))
  const location = useLocation()
  const redirectMessage = (location.state as { message?: string } | null)?.message

  const map = useMap()
  const unload = useUnload()
  const canOperate = hasRole('ADMIN', 'TECHNICIAN')

  const [selectedCode, setSelectedCode] = useState<string | null>(null)
  const [loadOpen, setLoadOpen] = useState(false)
  const [loadDestination, setLoadDestination] = useState<string | undefined>()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [unloadError, setUnloadError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  if (map.isPending) return <CircularProgress aria-label="Loading map" />
  if (map.isError) return <Alert severity="error">Could not load the map: {map.error.message}</Alert>

  const cells = map.data
  // Always read the selected cell from the latest poll, so the panel follows other sessions' changes.
  const selected = cells.find((c) => c.code === selectedCode) ?? null
  const freeCodes = cells.filter((c) => c.kind === 'storage' && !c.pallet).map((c) => c.code)
  const occupied = cells.filter((c) => c.pallet).length

  function openLoad(destination?: string) {
    setLoadDestination(destination)
    setLoadOpen(true)
  }

  function confirmUnload() {
    if (!selected?.pallet) return
    const { location: code, pallet_number } = selected.pallet
    setUnloadError(null)
    unload.mutate(code, {
      onSuccess: () => {
        setConfirmOpen(false)
        setToast(`Pallet ${pallet_number} unloaded from ${code}.`)
      },
      onError: (error) => setUnloadError(error instanceof ApiError ? error.detail : 'Unload failed.'),
    })
  }

  const details = selected && (
    <PalletDetails
      cell={selected}
      canOperate={canOperate}
      onClose={() => setSelectedCode(null)}
      onLoadHere={() => openLoad(selected.code)}
      onUnload={() => {
        setUnloadError(null)
        setConfirmOpen(true)
      }}
    />
  )

  return (
    <Stack spacing={2}>
      {redirectMessage && <Alert severity="warning">{redirectMessage}</Alert>}

      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Box>
          <Typography variant="h5" component="h1">
            Warehouse map
          </Typography>
          <Typography variant="body2" color="text.secondary" data-testid="map-summary">
            {occupied} occupied · {freeCodes.length} free · updates every 3 s
          </Typography>
        </Box>
        {canOperate && (
          <Button variant="contained" startIcon={<AddBoxIcon />} onClick={() => openLoad()} data-testid="load-button">
            Load
          </Button>
        )}
      </Stack>

      <Legend />

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} sx={{ alignItems: 'flex-start' }}>
        <WarehouseGrid cells={cells} selectedCode={selectedCode} onSelect={setSelectedCode} />
        {isDesktop && (
          <Paper variant="outlined" sx={{ width: 320, flexShrink: 0, minHeight: 200 }}>
            {details ?? (
              <Typography color="text.secondary" sx={{ p: 2 }}>
                Select a location to see its pallet.
              </Typography>
            )}
          </Paper>
        )}
      </Stack>

      {!isDesktop && (
        <Drawer anchor="bottom" open={!!selected} onClose={() => setSelectedCode(null)}>
          {details}
        </Drawer>
      )}

      {loadOpen && (
        <LoadDialog
          freeCodes={freeCodes}
          initialDestination={loadDestination}
          onClose={() => setLoadOpen(false)}
          onLoaded={(pallet) => {
            setLoadOpen(false)
            setSelectedCode(pallet.location)
            setToast(`Pallet ${pallet.pallet_number} loaded into ${pallet.location}.`)
          }}
        />
      )}

      {confirmOpen && selected?.pallet && (
        <ConfirmUnloadDialog
          pallet={selected.pallet}
          pending={unload.isPending}
          error={unloadError}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={confirmUnload}
        />
      )}

      <Snackbar
        open={!!toast}
        autoHideDuration={4000}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="success" variant="filled" onClose={() => setToast(null)} data-testid="toast">
          {toast}
        </Alert>
      </Snackbar>
    </Stack>
  )
}

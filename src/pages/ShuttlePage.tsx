import { Alert, Box, Card, CardContent, Chip, CircularProgress, LinearProgress, Stack, Typography } from '@mui/material'
import LocalShippingIcon from '@mui/icons-material/LocalShipping'
import { useShuttle } from '../api/queries'
import { formatDateTime } from '../format'

export function ShuttlePage() {
  const shuttle = useShuttle()

  if (shuttle.isPending) return <CircularProgress aria-label="Loading shuttle" />
  if (shuttle.isError) return <Alert severity="error">Could not load the shuttle: {shuttle.error.message}</Alert>

  const { identifier, status, battery_percent, updated_at } = shuttle.data
  const batteryColor = battery_percent < 20 ? 'error' : battery_percent < 50 ? 'warning' : 'success'

  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">
        Shuttle status
      </Typography>
      <Card sx={{ maxWidth: 480 }} data-testid="shuttle-card">
        <CardContent>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <LocalShippingIcon fontSize="large" color="primary" />
              <Box sx={{ flexGrow: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  Identifier
                </Typography>
                <Typography variant="h6" data-testid="shuttle-id">
                  {identifier}
                </Typography>
              </Box>
              <Chip label={status} color="primary" variant="outlined" data-testid="shuttle-status" />
            </Stack>
            <Box>
              <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                <Typography variant="body2">Battery</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }} data-testid="shuttle-battery">
                  {battery_percent}%
                </Typography>
              </Stack>
              <LinearProgress
                variant="determinate"
                value={battery_percent}
                color={batteryColor}
                sx={{ height: 10, borderRadius: 5, mt: 0.5 }}
                aria-label={`Battery ${battery_percent} percent`}
              />
            </Box>
            <Typography variant="caption" color="text.secondary">
              Last updated {formatDateTime(updated_at)}. Values come from the database; the shuttle is not simulated.
            </Typography>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  )
}

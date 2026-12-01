import { Button, Stack, Typography } from '@mui/material'
import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
      <Typography variant="h5" component="h1">
        Page not found
      </Typography>
      <Typography color="text.secondary">That page doesn't exist.</Typography>
      <Button component={Link} to="/" variant="contained">
        Back to the map
      </Button>
    </Stack>
  )
}

import { useState } from 'react'
import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useDashboard } from '../api/queries'
import { formatDateTime } from '../format'
import { chartColors } from '../theme'
import type { HistoryPoint } from '../types'

/** 'YYYY-MM-DD' (a UTC day) -> 'Nov 29'. */
function dayLabel(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

function StatCard({ label, value, testId }: { label: string; value: string | number; testId: string }) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
        <Typography variant="h4" component="p" data-testid={testId}>
          {value}
        </Typography>
      </CardContent>
    </Card>
  )
}

function HistoryChart({ history }: { history: HistoryPoint[] }) {
  const data = history.map((h, i) => ({
    ...h,
    label: i === history.length - 1 ? `${dayLabel(h.date)} (today)` : dayLabel(h.date),
  }))
  return (
    <Box sx={{ width: '100%', height: 300 }} data-testid="history-chart">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 16, left: -20, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e0e0e0" />
          <XAxis dataKey="label" tick={{ fontSize: 12 }} interval={0} angle={-30} textAnchor="end" height={64} />
          <YAxis domain={[0, 24]} ticks={[0, 6, 12, 18, 24]} tick={{ fontSize: 12 }} />
          <Tooltip cursor={{ fill: 'rgba(0,0,0,0.05)' }} />
          <Legend verticalAlign="top" height={28} />
          {/* White stroke = 2px gap between the stacked segments. */}
          <Bar dataKey="occupied" name="Occupied" stackId="a" fill={chartColors.occupied} stroke="#fff" strokeWidth={2} />
          <Bar
            dataKey="free"
            name="Free"
            stackId="a"
            fill={chartColors.free}
            stroke="#fff"
            strokeWidth={2}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </Box>
  )
}

export function DashboardPage() {
  const dashboard = useDashboard()
  const [search, setSearch] = useState('')

  if (dashboard.isPending) return <CircularProgress aria-label="Loading dashboard" />
  if (dashboard.isError) return <Alert severity="error">Could not load the dashboard: {dashboard.error.message}</Alert>

  const d = dashboard.data
  const query = search.trim().toLowerCase()
  const pallets = d.in_stock.filter(
    (p) =>
      !query ||
      [p.pallet_number, p.barcode, p.product_name, p.location].some((v) => v.toLowerCase().includes(query)),
  )

  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h1">
        Dashboard
      </Typography>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' } }}>
        <StatCard label="Occupied" value={d.occupied} testId="stat-occupied" />
        <StatCard label="Free" value={d.free} testId="stat-free" />
        <StatCard label="Total storage" value={d.total} testId="stat-total" />
        <StatCard label="Occupancy" value={`${d.occupancy_percent}%`} testId="stat-percent" />
      </Box>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" component="h2">
          Occupancy, last 7 days
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Each bar is the stock level at the end of that UTC day (23:59:59 UTC); today's bar is the live count and
          matches the map. Values are derived from pallet load/unload times, so sample and real operations appear
          the same way.
        </Typography>
        <HistoryChart history={d.history} />
        <TableContainer sx={{ mt: 1 }}>
          <Table size="small" aria-label="Occupancy history values">
            <TableHead>
              <TableRow>
                <TableCell>Day (UTC)</TableCell>
                <TableCell align="right">Occupied</TableCell>
                <TableCell align="right">Free</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {d.history.map((h) => (
                <TableRow key={h.date}>
                  <TableCell>{dayLabel(h.date)}</TableCell>
                  <TableCell align="right">{h.occupied}</TableCell>
                  <TableCell align="right">{h.free}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, mb: 1 }}
        >
          <Typography variant="h6" component="h2">
            Pallets in stock ({d.in_stock.length})
          </Typography>
          <TextField
            size="small"
            label="Search pallet, barcode, product"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Stack>
        <TableContainer>
          <Table size="small" aria-label="Pallets in stock" data-testid="in-stock-table">
            <TableHead>
              <TableRow>
                <TableCell>Location</TableCell>
                <TableCell>Pallet</TableCell>
                <TableCell>Product</TableCell>
                <TableCell align="right">Qty</TableCell>
                <TableCell>Barcode</TableCell>
                <TableCell>Loaded</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {pallets.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{p.location}</TableCell>
                  <TableCell>{p.pallet_number}</TableCell>
                  <TableCell>{p.product_name}</TableCell>
                  <TableCell align="right">{p.quantity}</TableCell>
                  <TableCell>{p.barcode}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    {formatDateTime(p.loaded_at)} by {p.loaded_by}
                  </TableCell>
                </TableRow>
              ))}
              {pallets.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6}>No pallets match.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" component="h2">
          Recent activity
        </Typography>
        <List dense>
          {d.recent_activity.map((e, i) => (
            <ListItem key={`${e.type}-${e.pallet_number}-${e.at}-${i}`} disableGutters>
              <Chip
                label={e.type === 'LOAD' ? 'Load' : 'Unload'}
                size="small"
                color={e.type === 'LOAD' ? 'primary' : 'default'}
                sx={{ mr: 1.5, minWidth: 64 }}
              />
              <ListItemText
                primary={`${e.pallet_number} ${e.type === 'LOAD' ? '→' : '←'} ${e.location} · ${e.product_name}`}
                secondary={`${formatDateTime(e.at)} by ${e.user ?? 'unknown'}`}
              />
            </ListItem>
          ))}
        </List>
      </Paper>
    </Stack>
  )
}

import { useState } from 'react'
import {
  AppBar,
  Box,
  Button,
  Chip,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
} from '@mui/material'
import DashboardIcon from '@mui/icons-material/Dashboard'
import GridViewIcon from '@mui/icons-material/GridView'
import LocalShippingIcon from '@mui/icons-material/LocalShipping'
import LogoutIcon from '@mui/icons-material/Logout'
import MenuIcon from '@mui/icons-material/Menu'
import PeopleIcon from '@mui/icons-material/People'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import type { Role } from '../types'

const DRAWER_WIDTH = 220

const NAV_ITEMS: { to: string; label: string; icon: React.ReactNode; roles?: Role[] }[] = [
  { to: '/', label: 'Warehouse map', icon: <GridViewIcon /> },
  { to: '/dashboard', label: 'Dashboard', icon: <DashboardIcon />, roles: ['ADMIN', 'AUDITOR'] },
  { to: '/users', label: 'Users', icon: <PeopleIcon />, roles: ['ADMIN'] },
  { to: '/shuttle', label: 'Shuttle', icon: <LocalShippingIcon /> },
]

export function AppLayout() {
  const { user, logout, hasRole } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  // The UI only hides what a role can't use; the API is the real gate.
  const items = NAV_ITEMS.filter((item) => !item.roles || hasRole(...item.roles))

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  const nav = (
    <Box component="nav" aria-label="Main navigation">
      <Toolbar />
      <List>
        {items.map((item) => (
          <ListItemButton
            key={item.to}
            component={NavLink}
            to={item.to}
            end={item.to === '/'}
            onClick={() => setMobileOpen(false)}
            sx={{ '&.active': { bgcolor: 'action.selected', fontWeight: 600 } }}
          >
            <ListItemIcon>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} />
          </ListItemButton>
        ))}
      </List>
      <Divider />
      <Box sx={{ p: 2, display: { md: 'none' } }}>
        <Button fullWidth variant="outlined" startIcon={<LogoutIcon />} onClick={handleLogout}>
          Log out
        </Button>
      </Box>
    </Box>
  )

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar sx={{ gap: 1 }}>
          <IconButton
            color="inherit"
            edge="start"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
            sx={{ display: { md: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontSize: { xs: '1rem', sm: '1.25rem' } }} noWrap>
            Warehouse WMS
          </Typography>
          <Typography variant="body2" sx={{ display: { xs: 'none', sm: 'block' } }} data-testid="current-user">
            {user?.username}
          </Typography>
          <Chip
            label={user?.role}
            size="small"
            data-testid="current-role"
            sx={{ bgcolor: 'rgba(255,255,255,0.2)', color: 'inherit' }}
          />
          <Button
            color="inherit"
            startIcon={<LogoutIcon />}
            onClick={handleLogout}
            sx={{ display: { xs: 'none', md: 'inline-flex' } }}
          >
            Log out
          </Button>
        </Toolbar>
      </AppBar>

      {/* Temporary drawer on phones/tablets, permanent from the md breakpoint up. */}
      <Drawer
        variant="temporary"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        sx={{ display: { xs: 'block', md: 'none' }, '& .MuiDrawer-paper': { width: DRAWER_WIDTH } }}
      >
        {nav}
      </Drawer>
      <Drawer
        variant="permanent"
        sx={{
          display: { xs: 'none', md: 'block' },
          width: DRAWER_WIDTH,
          flexShrink: 0,
          '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
        }}
      >
        {nav}
      </Drawer>

      <Box component="main" sx={{ flexGrow: 1, minWidth: 0, p: { xs: 2, md: 3 } }}>
        <Toolbar />
        <Outlet />
      </Box>
    </Box>
  )
}

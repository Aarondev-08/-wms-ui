import { useState } from 'react'
import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Paper,
  Snackbar,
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
import PersonAddIcon from '@mui/icons-material/PersonAdd'
import { ApiError } from '../api/client'
import { useCreateUser, useSetPassword, useUpdateUser, useUsers } from '../api/queries'
import { useAuth } from '../auth/AuthContext'
import type { Role, User } from '../types'

// Admins can only assign these roles (the API enforces it too).
const ASSIGNABLE: Role[] = ['TECHNICIAN', 'AUDITOR']

function errorText(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong.'
  const fields = Object.entries(error.fieldErrors)
  if (fields.length === 0) return error.detail
  return fields.map(([field, msgs]) => `${field}: ${msgs.join(' ')}`).join(' · ')
}

function CreateUserDialog({ onClose, onDone }: { onClose: () => void; onDone: (msg: string) => void }) {
  const create = useCreateUser()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('TECHNICIAN')

  function submit(event: React.FormEvent) {
    event.preventDefault()
    create.mutate(
      { username: username.trim(), password, role },
      { onSuccess: (user) => onDone(`User ${user.username} created.`) },
    )
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={submit}>
        <DialogTitle>Create user</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {create.isError && <Alert severity="error">{errorText(create.error)}</Alert>}
            <TextField label="Username" value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus />
            <TextField
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              helperText="At least 12 characters, not entirely numeric, not a common password."
              required
              autoComplete="new-password"
            />
            <TextField
              select
              label="Role"
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              slotProps={{ select: { native: true } }}
            >
              {ASSIGNABLE.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={create.isPending} data-testid="create-user-submit">
            Create
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function PasswordDialog({ user, onClose, onDone }: { user: User; onClose: () => void; onDone: (msg: string) => void }) {
  const setPw = useSetPassword()
  const [password, setPassword] = useState('')

  function submit(event: React.FormEvent) {
    event.preventDefault()
    setPw.mutate({ id: user.id, password }, { onSuccess: () => onDone(`Password reset for ${user.username}.`) })
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={submit}>
        <DialogTitle>Reset password for {user.username}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {setPw.isError && <Alert severity="error">{errorText(setPw.error)}</Alert>}
            <TextField
              label="New password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              helperText="At least 12 characters. Their current sessions will be signed out."
              required
              autoFocus
              autoComplete="new-password"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={setPw.isPending}>
            Reset password
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function AccessDialog({ user, onClose, onDone }: { user: User; onClose: () => void; onDone: (msg: string) => void }) {
  const update = useUpdateUser()
  const deactivating = user.is_active

  function confirm() {
    update.mutate(
      { id: user.id, is_active: !user.is_active },
      { onSuccess: () => onDone(`${user.username} ${deactivating ? 'deactivated' : 'reactivated'}.`) },
    )
  }

  return (
    <Dialog open onClose={onClose}>
      <DialogTitle>{deactivating ? 'Deactivate' : 'Reactivate'} {user.username}?</DialogTitle>
      <DialogContent>
        {update.isError && <Alert severity="error" sx={{ mb: 2 }}>{errorText(update.error)}</Alert>}
        <DialogContentText>
          {deactivating
            ? 'They will be signed out and can no longer log in. Their load/unload history is kept.'
            : 'They will be able to log in again with their existing password.'}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          color={deactivating ? 'error' : 'primary'}
          onClick={confirm}
          disabled={update.isPending}
          data-testid="access-confirm"
        >
          {deactivating ? 'Deactivate' : 'Reactivate'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

type DialogState =
  | { kind: 'create' }
  | { kind: 'password'; user: User }
  | { kind: 'access'; user: User }
  | null

export function UsersPage() {
  const { user: me } = useAuth()
  const users = useUsers()
  const update = useUpdateUser()
  const [dialog, setDialog] = useState<DialogState>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [roleError, setRoleError] = useState<string | null>(null)

  function done(message: string) {
    setDialog(null)
    setToast(message)
  }

  function changeRole(user: User, role: Role) {
    setRoleError(null)
    update.mutate(
      { id: user.id, role },
      {
        onSuccess: () => setToast(`${user.username} is now ${role}.`),
        onError: (error) => setRoleError(errorText(error)),
      },
    )
  }

  if (users.isPending) return <CircularProgress aria-label="Loading users" />
  if (users.isError) return <Alert severity="error">Could not load users: {users.error.message}</Alert>

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h5" component="h1">
          Users
        </Typography>
        <Button
          variant="contained"
          startIcon={<PersonAddIcon />}
          onClick={() => setDialog({ kind: 'create' })}
          data-testid="create-user-button"
        >
          Create user
        </Button>
      </Stack>
      {roleError && <Alert severity="error" onClose={() => setRoleError(null)}>{roleError}</Alert>}

      <TableContainer component={Paper} variant="outlined">
        <Table size="small" aria-label="Users">
          <TableHead>
            <TableRow>
              <TableCell>Username</TableCell>
              <TableCell>Role</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {users.data.map((u) => {
              // Admin rows (including your own) are managed outside the UI: the API
              // blocks self-lock-out and changes to admin accounts anyway.
              const editable = u.role !== 'ADMIN' && u.id !== me?.id
              return (
                <TableRow key={u.id} data-testid={`user-row-${u.username}`}>
                  <TableCell>
                    {u.username}
                    {u.id === me?.id && ' (you)'}
                  </TableCell>
                  <TableCell>
                    {editable ? (
                      <TextField
                        select
                        size="small"
                        value={u.role}
                        onChange={(e) => changeRole(u, e.target.value as Role)}
                        slotProps={{ select: { native: true }, htmlInput: { 'aria-label': `Role for ${u.username}` } }}
                      >
                        {ASSIGNABLE.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </TextField>
                    ) : (
                      u.role
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={u.is_active ? 'Active' : 'Deactivated'}
                      color={u.is_active ? 'success' : 'default'}
                    />
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    {u.id !== me?.id && (
                      <Button size="small" onClick={() => setDialog({ kind: 'password', user: u })}>
                        Reset password
                      </Button>
                    )}
                    {editable && (
                      <Button
                        size="small"
                        color={u.is_active ? 'error' : 'primary'}
                        onClick={() => setDialog({ kind: 'access', user: u })}
                      >
                        {u.is_active ? 'Deactivate' : 'Reactivate'}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableContainer>

      {dialog?.kind === 'create' && <CreateUserDialog onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'password' && <PasswordDialog user={dialog.user} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'access' && <AccessDialog user={dialog.user} onClose={() => setDialog(null)} onDone={done} />}

      <Snackbar open={!!toast} autoHideDuration={4000} onClose={() => setToast(null)}>
        <Alert severity="success" variant="filled" onClose={() => setToast(null)}>
          {toast}
        </Alert>
      </Snackbar>
    </Stack>
  )
}

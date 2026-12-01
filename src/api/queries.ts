// Every piece of server data goes through TanStack Query. Polling and cache
// invalidation live here so components stay simple.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MAP_POLL_MS } from '../config'
import type { Cell, Dashboard, LoadInput, Pallet, Role, Shuttle, User } from '../types'
import { api } from './client'

export function useMap() {
  // refetchInterval pauses automatically while the tab is hidden.
  return useQuery({
    queryKey: ['map'],
    queryFn: () => api<Cell[]>('/api/warehouse/map/'),
    refetchInterval: MAP_POLL_MS,
  })
}

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<Dashboard>('/api/dashboard/'),
    refetchInterval: MAP_POLL_MS,
  })
}

export function useShuttle() {
  return useQuery({
    queryKey: ['shuttle'],
    queryFn: () => api<Shuttle>('/api/shuttle/'),
    refetchInterval: 10_000,
  })
}

export function useUsers() {
  return useQuery({ queryKey: ['users'], queryFn: () => api<User[]>('/api/users/') })
}

// No optimistic updates: wait for the server, then refetch. onSettled runs on
// success AND on error, so a 409 (someone else got there first) also re-syncs the map.
function useStockMutation<TInput>(request: (input: TInput) => Promise<Pallet>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: request,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['map'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useLoad() {
  return useStockMutation((input: LoadInput) => api<Pallet>('/api/pallets/load/', { method: 'POST', body: input }))
}

export function useUnload() {
  return useStockMutation((code: string) => api<Pallet>(`/api/locations/${code}/unload/`, { method: 'POST' }))
}

function useUserMutation<TInput, TResult>(request: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: request,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })
}

export function useCreateUser() {
  return useUserMutation((input: { username: string; password: string; role: Role }) =>
    api<User>('/api/users/', { method: 'POST', body: input }),
  )
}

export function useUpdateUser() {
  return useUserMutation((input: { id: number; role?: Role; is_active?: boolean }) => {
    const { id, ...changes } = input
    return api<User>(`/api/users/${id}/`, { method: 'PATCH', body: changes })
  })
}

export function useSetPassword() {
  return useUserMutation((input: { id: number; password: string }) =>
    api<null>(`/api/users/${input.id}/set-password/`, { method: 'POST', body: { password: input.password } }),
  )
}

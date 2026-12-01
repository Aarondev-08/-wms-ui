// Mirrors the JSON returned by wms-api.

export type Role = 'ADMIN' | 'AUDITOR' | 'TECHNICIAN'

export interface User {
  id: number
  username: string
  role: Role
  is_active: boolean
  date_joined: string
  last_login: string | null
}

export interface Pallet {
  id: number
  pallet_number: string
  barcode: string
  product_name: string
  quantity: number
  location: string
  status: 'IN_STOCK' | 'UNLOADED'
  loaded_at: string
  loaded_by: string
  unloaded_at: string | null
  unloaded_by: string | null
}

export interface Cell {
  code: string
  column: string
  row: number
  kind: 'transfer' | 'storage'
  pallet: Pallet | null
}

export interface HistoryPoint {
  date: string
  occupied: number
  free: number
}

export interface ActivityEvent {
  type: 'LOAD' | 'UNLOAD'
  at: string
  user: string | null
  pallet_number: string
  location: string
  product_name: string
}

export interface Dashboard {
  total: number
  occupied: number
  free: number
  occupancy_percent: number
  history: HistoryPoint[]
  in_stock: Pallet[]
  recent_activity: ActivityEvent[]
}

export interface Shuttle {
  identifier: string
  status: string
  battery_percent: number
  updated_at: string
}

export interface LoadInput {
  pallet_number: string
  barcode: string
  product_name: string
  quantity: number
  destination: string
}

export interface LoginResponse {
  token: string
  user: User
}

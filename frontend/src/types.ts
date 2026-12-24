import type { AppError } from './lib/errors'

export type ConnectionMode = 'wired' | 'wireless'

export interface AppConfig {
  dim_delay_hours: number
  ip_address: string
  keep_awake_interval_secs: number
  last_connection_mode: ConnectionMode | null
  auto_start?: boolean
  close_to_tray?: boolean
  auto_stop_hours?: number
}

export interface ConnectionStatus {
  is_usb_connected: boolean
  is_adb_tcp_connected: boolean
}

export interface RuntimeStatus {
  elapsed_secs: number | null
  interval: number | null
  dim_hours: number | null
  debug: boolean
  restore_pending: boolean
}

export interface SetupOutcome {
  ip: string
  already_connected: boolean
}

export type ConnectionResult =
  | { kind: 'loading' }
  | { kind: 'success'; status: ConnectionStatus }
  | { kind: 'error'; error: AppError }

export function isConnected(result: ConnectionResult, mode: ConnectionMode | null) {
  return (
    result.kind === 'success' &&
    (mode === 'wired'
      ? result.status.is_usb_connected
      : mode === 'wireless' && result.status.is_adb_tcp_connected)
  )
}

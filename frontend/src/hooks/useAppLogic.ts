import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { listen } from '@tauri-apps/api/event'
import { isTauri } from '@tauri-apps/api/core'
import { api } from '../lib/api'
import { useSettings } from './useSettings'
import { useConnection } from './useConnection'
import { useRuntime } from './useRuntime'
import { useTheme } from './useTheme'
import { formatErrorLog, type AppError } from '../lib/errors'
import {
  INITIAL_SETUP_STEPS,
  updateSetupSteps,
  type SetupProgressPayload,
  type SetupStepItem,
} from '../lib/setupSteps'

export function useAppLogic() {
  const { t, i18n } = useTranslation()
  const settings = useSettings()
  const runtime = useRuntime()
  const connection = useConnection(
    runtime.ready ? settings.config : null,
    settings.update,
    runtime.running || runtime.busy,
  )
  const { theme, setTheme } = useTheme()
  const config = settings.config
  const mode = config?.last_connection_mode ?? null
  const status = connection.result.kind === 'success' ? connection.result.status : null
  const connectionError: AppError | null =
    connection.error ?? (connection.result.kind === 'error' ? connection.result.error : null)

  const [wirelessSetupStatus, setWirelessSetupStatus] = useState<
    'idle' | 'loading' | 'success' | 'error'
  >('idle')
  const [setupSteps, setSetupSteps] = useState<SetupStepItem[]>(INITIAL_SETUP_STEPS)

  useEffect(() => {
    if (!isTauri()) return
    const unlisten = listen<SetupProgressPayload>('setup-progress', (event) => {
      setSetupSteps((prev) => updateSetupSteps(prev, event.payload))
      if (event.payload.state === 'failed') {
        const detailStr = event.payload.detail ? ` (${event.payload.detail})` : ''
        runtime.addLog(`${t(`setup_step_${event.payload.step}`)}: failed${detailStr}`)
      }
    }).catch(() => () => {})

    return () => {
      void unlisten.then((stop) => stop())
    }
  }, [t, runtime.addLog])

  useEffect(() => {
    if (connectionError) {
      runtime.addLog(formatErrorLog(connectionError, t, runtime.debug))
    }
  }, [connectionError, runtime.addLog, runtime.debug, t])

  useEffect(() => {
    if (runtime.error) {
      runtime.addLog(formatErrorLog(runtime.error, t, runtime.debug))
    }
  }, [runtime.error, runtime.addLog, runtime.debug, t])

  const resetSetup = useCallback(() => {
    setSetupSteps(INITIAL_SETUP_STEPS)
    setWirelessSetupStatus('idle')
    connection.clearError()
  }, [connection.clearError])

  const setupWireless = async () => {
    setSetupSteps(INITIAL_SETUP_STEPS)
    setWirelessSetupStatus('loading')
    runtime.addLog(t('log_wireless_init'))
    const connected = await connection.setup()
    setWirelessSetupStatus(connected ? 'success' : 'error')
    if (connected) {
      runtime.addLog(t('log_wireless_complete'))
    }
    return connected
  }

  const checkDevices = async () => {
    setSetupSteps(INITIAL_SETUP_STEPS)
    runtime.addLog(t('log_checking_devices'))
    const connected = await connection.connect('wired')
    if (connected) {
      runtime.addLog(t('wired_status_success'))
    }
    return connected
  }

  const connectManual = async (address: string) => {
    setSetupSteps(INITIAL_SETUP_STEPS)
    setWirelessSetupStatus('idle')
    runtime.addLog(t('log_connecting_manual', { ip: address }))
    const connected = await connection.connect('wireless', address)
    if (connected) {
      runtime.addLog(t('log_auto_connect_success', { ip: address }))
    }
    return connected
  }

  const toggleKeepAwake = async () => {
    const wasRunning = runtime.running
    const interval = config?.keep_awake_interval_secs ?? 10
    const ok = await runtime.toggle(
      mode,
      connection.connected,
      connection.busy || settings.isSaving,
    )
    if (ok) {
      runtime.addLog(wasRunning ? t('log_stopped_loop') : t('log_started_loop', { interval }))
    }
  }

  const [wantsAutoStart, setWantsAutoStart] = useState(false)
  const claimed = useRef(false)
  useEffect(() => {
    if (!runtime.ready || !config || claimed.current) return
    claimed.current = true
    void api
      .claimAutoStart(new AbortController().signal)
      .then(setWantsAutoStart, (e) => runtime.addLog(String(e)))
  }, [runtime.ready, config, runtime.addLog])

  useEffect(() => {
    if (!wantsAutoStart || connection.busy || runtime.busy || settings.isSaving) return
    if (
      runtime.running ||
      connection.autoStatus === 'skipped' ||
      connection.autoStatus === 'failed'
    ) {
      setWantsAutoStart(false)
    } else if (connection.autoStatus === 'success' && connection.connected) {
      setWantsAutoStart(false)
      void toggleKeepAwake()
    }
  }, [
    wantsAutoStart,
    runtime.running,
    runtime.busy,
    settings.isSaving,
    connection.connected,
    connection.busy,
    connection.autoStatus,
  ])

  const toggleDebugMode = async (enabled: boolean) => {
    await runtime.toggleDebug(enabled)
    runtime.addLog(t(enabled ? 'log_debug_enabled' : 'log_debug_disabled'))
  }

  return {
    t,
    i18n,
    theme,
    setTheme,
    settings,
    runtime,
    connection,
    setupSteps,
    resetSetup,
    logs: runtime.logs,
    isRunning: runtime.running,
    isDebug: runtime.debug,
    isConnecting: connection.busy,
    runtimeError: runtime.error,
    deviceIp: config?.ip_address ?? '',
    connectionMode: mode,
    isConnected: connection.connected,
    connectionStatus: status,
    connectionError,
    dimAfterHours: config?.dim_delay_hours ?? 1,
    keepAwakeInterval: config?.keep_awake_interval_secs ?? 10,
    changeLanguage: (language: string) => {
      void i18n.changeLanguage(language)
    },
    toggleDebugMode,
    checkDevices,
    setupWireless,
    connectManual,
    toggleKeepAwake,
    options: {
      auto_start: config?.auto_start ?? false,
      close_to_tray: config?.close_to_tray ?? true,
      auto_stop_hours: config?.auto_stop_hours ?? 0,
    },
    updateOptions: settings.update,
    autoConnectStatus: connection.autoStatus,
    autoConnectAttempt: connection.attempt,
    retryAutoConnect: () => connection.connect(mode ?? 'wired', config?.ip_address ?? '', true),
    dismissAutoConnect: connection.dismiss,
    wirelessSetupStatus,
    wiredSetupStatus: (connection.busy
      ? 'loading'
      : connectionError
        ? 'error'
        : status?.is_usb_connected
          ? 'success'
          : 'idle') as 'loading' | 'error' | 'idle' | 'success',
  }
}

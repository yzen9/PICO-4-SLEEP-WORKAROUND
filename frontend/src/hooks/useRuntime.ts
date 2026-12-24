import { useCallback, useEffect, useRef, useState } from 'react'
import { isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { api } from '../lib/api'
import { toAppError, type AppError } from '../lib/errors'
import type { ConnectionMode, RuntimeStatus } from '../types'

export function useRuntime() {
  const [status, setStatus] = useState<RuntimeStatus | null>(null)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AppError | null>(null)
  const [logs, setLogs] = useState<string[]>([])
  const addLog = useCallback((message: string) => {
    setLogs((values) =>
      [`[${new Date().toLocaleTimeString()}] ${message}`, ...values].slice(0, 300),
    )
  }, [])
  const lifecycle = useRef<AbortController | null>(null)
  const lock = useRef(false)
  const revision = useRef(0)
  const refresh = useCallback(async (signal: AbortSignal) => {
    const request = ++revision.current
    try {
      const next = await api.runtime(signal)
      if (signal.aborted || revision.current !== request) return
      setStatus(next)
      setStartedAt(next.elapsed_secs === null ? null : Date.now() - next.elapsed_secs * 1000)
      if (next.restore_pending) setError({ code: 'restore_failed' })
    } catch (e) {
      if (signal.aborted || revision.current !== request) return
      setStatus(null)
      setError(toAppError(e))
    }
  }, [])

  useEffect(() => {
    if (!isTauri()) return
    const controller = new AbortController()
    const { signal } = controller
    lifecycle.current = controller
    const unlisten = listen<string>('debug-log', (event) => {
      if (!signal.aborted) addLog(event.payload)
    })
    const unlistenStop = listen<AppError | null>('keep-awake-stopped', ({ payload }) => {
      if (signal.aborted) return
      setError(payload)
      void refresh(signal)
    })
    // Subscribe before the first snapshot so a timer firing during tray reopen is not missed.
    void Promise.all([unlistenStop, unlisten])
      .then(() => {
        if (!signal.aborted) void refresh(signal)
      })
      .catch((e) => {
        if (!signal.aborted) setError(toAppError(e))
      })
    return () => {
      controller.abort()
      for (const listener of [unlistenStop, unlisten])
        void listener.then(
          (stop) => stop(),
          () => {},
        )
      lock.current = false
    }
  }, [addLog, refresh])

  const running = startedAt !== null
  const toggle = async (mode: ConnectionMode | null, connected: boolean, blocked: boolean) => {
    const signal = lifecycle.current?.signal
    if (
      !signal ||
      signal.aborted ||
      lock.current ||
      !status ||
      blocked ||
      (!running && (!mode || !connected))
    )
      return false
    lock.current = true
    setBusy(true)
    setError(null)
    try {
      if (running) await api.stop(signal)
      else if (mode) await api.start(mode, signal)
      return true
    } catch (e) {
      if (!signal.aborted) setError(toAppError(e))
      return false
    } finally {
      if (!signal.aborted) await refresh(signal)
      if (!signal.aborted) {
        lock.current = false
        setBusy(false)
      }
    }
  }
  const toggleDebug = async (enabled: boolean) => {
    const signal = lifecycle.current?.signal
    if (!signal || signal.aborted) return
    await api.debug(enabled, signal)
    if (!signal.aborted) setStatus((current) => current && { ...current, debug: enabled })
  }
  return {
    running,
    startedAt,
    status,
    ready: status !== null,
    busy,
    debug: status?.debug ?? false,
    error,
    logs,
    addLog,
    toggle,
    toggleDebug,
  }
}

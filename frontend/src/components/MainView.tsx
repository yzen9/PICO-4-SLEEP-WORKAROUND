import { useState, useEffect } from 'react'
import { Button } from '@charcoal-ui/react'
import { isTauri } from '@tauri-apps/api/core'
import { useAppContext } from '../context/AppContext'
import { AppHeader } from './ui/AppHeader'
import { Sheet } from './ui/Sheet'
import { ModeSelectScreen } from './screens/ModeSelectScreen'
import { PrepareScreen } from './screens/PrepareScreen'
import { OperateScreen } from './screens/OperateScreen'
import { ErrorCard } from './ErrorCard'
import { Settings } from './Settings'
import { Logs } from './Logs'
import type { ConnectionMode } from '../types'

type Screen = 'mode' | 'prepare' | 'operate'
type SheetType = 'settings' | 'logs' | null

export function MainView() {
  const {
    t,
    connectionMode,
    isRunning,
    autoConnectStatus,
    dismissAutoConnect,
    retryAutoConnect,
    autoConnectAttempt,
    deviceIp,
    connectionError,
    resetSetup,
    runtime,
    settings,
  } = useAppContext()
  const [screen, setScreen] = useState<Screen>('mode')
  const [targetMode, setTargetMode] = useState<ConnectionMode>('wireless')
  const [activeSheet, setActiveSheet] = useState<SheetType>(null)
  const startupError = settings.error ?? (!runtime.ready ? runtime.error : null)
  const desktop = isTauri()
  const connecting = desktop && (autoConnectStatus === 'idle' || autoConnectStatus === 'connecting')
  const failed = autoConnectStatus === 'failed'

  useEffect(() => {
    if ((autoConnectStatus === 'success' || isRunning) && connectionMode) {
      setTargetMode(connectionMode)
      setScreen('operate')
    }
  }, [autoConnectStatus, isRunning, connectionMode])

  return (
    <div className='relative flex flex-col h-screen text-[var(--app-text)]'>
      <AppHeader onOpenSettings={() => setActiveSheet('settings')} />
      {!desktop && (
        <p className='px-5 text-center text-xs text-[var(--app-text-muted)]'>
          {t('desktop_required')}
        </p>
      )}
      {startupError || connecting || failed ? (
        <div className='flex-1 min-h-0 flex flex-col px-5 py-4 overflow-y-auto custom-scrollbar'>
          <div className='glass rounded-3xl p-6 w-full max-w-sm m-auto text-center flex flex-col gap-4'>
            {startupError ? (
              <>
                <ErrorCard error={startupError} />
                <Button onClick={() => window.location.reload()} variant='Default' fullWidth>
                  {t('btn_try_again')}
                </Button>
              </>
            ) : failed ? (
              <>
                <ErrorCard
                  error={connectionError}
                  fallbackMessage={t('auto_connect_failed_desc', { ip: deviceIp })}
                />
                <Button onClick={retryAutoConnect} variant='Default' fullWidth>
                  {t('btn_try_again')}
                </Button>
                <Button
                  onClick={() => {
                    resetSetup()
                    dismissAutoConnect()
                    setTargetMode('wireless')
                    setScreen('prepare')
                  }}
                  variant='Navigation'
                  fullWidth
                >
                  {t('btn_wireless_setup')}
                </Button>
                <button
                  type='button'
                  onClick={() => {
                    resetSetup()
                    dismissAutoConnect()
                    setScreen('mode')
                  }}
                  className='text-xs text-[var(--app-text-muted)] hover:text-[var(--app-text)] py-1 cursor-pointer'
                >
                  {t('btn_manual_setup')}
                </button>
              </>
            ) : (
              <div role='status' className='flex flex-col items-center gap-4 py-4'>
                <span className='w-8 h-8 border-3 border-gray-200 dark:border-gray-700 border-t-brand rounded-full animate-spin' />
                <p className='text-sm font-semibold'>
                  {autoConnectStatus === 'idle' || !connectionMode
                    ? t('status_checking')
                    : t(
                        connectionMode === 'wired' ? 'auto_connect_wired' : 'auto_connect_wireless',
                        {
                          ip: deviceIp,
                          attempt: Math.max(1, autoConnectAttempt),
                        },
                      )}
                </p>
              </div>
            )}
          </div>
        </div>
      ) : screen === 'mode' ? (
        <ModeSelectScreen
          onNext={(mode) => {
            resetSetup()
            setTargetMode(mode)
            setScreen('prepare')
          }}
          onBack={() => setScreen('operate')}
        />
      ) : screen === 'prepare' ? (
        <PrepareScreen
          mode={targetMode}
          onBack={() => {
            resetSetup()
            setScreen('mode')
          }}
          onSuccess={() => setScreen('operate')}
        />
      ) : (
        <OperateScreen
          onChangeConnection={() => {
            resetSetup()
            setScreen('mode')
          }}
          onOpenLogs={() => setActiveSheet('logs')}
        />
      )}
      <Sheet
        title={t('settings_title')}
        isOpen={activeSheet === 'settings'}
        onClose={() => setActiveSheet(null)}
      >
        <Settings onClose={() => setActiveSheet(null)} />
      </Sheet>
      <Sheet
        title={t('tab_logs')}
        isOpen={activeSheet === 'logs'}
        onClose={() => setActiveSheet(null)}
      >
        <Logs />
      </Sheet>
    </div>
  )
}

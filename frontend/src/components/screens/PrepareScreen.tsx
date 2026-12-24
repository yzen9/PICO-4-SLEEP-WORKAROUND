import { useEffect, useRef, useState } from 'react'
import { isTauri } from '@tauri-apps/api/core'
import { Button } from '@charcoal-ui/react'
import { useAppContext } from '../../context/AppContext'
import { StepIndicator } from '../ui/StepIndicator'
import { SetupChecklist } from '../SetupChecklist'
import { ErrorCard } from '../ErrorCard'
import type { ConnectionMode } from '../../types'

interface PrepareScreenProps {
  mode: ConnectionMode
  onBack: () => void
  onSuccess: () => void
}

export function PrepareScreen({ mode, onBack, onSuccess }: PrepareScreenProps) {
  const {
    t,
    setupWireless,
    checkDevices,
    wirelessSetupStatus,
    wiredSetupStatus,
    isConnecting,
    setupSteps,
    connectionError,
    connectionStatus,
    connectManual,
    deviceIp,
    resetSetup,
  } = useAppContext()

  const isWireless = mode === 'wireless'
  const [manual, setManual] = useState(false)
  const [address, setAddress] = useState(deviceIp)
  const isUsbDetected = Boolean(connectionStatus?.is_usb_connected)
  const isBusy =
    isConnecting ||
    (isWireless ? wirelessSetupStatus === 'loading' : wiredSetupStatus === 'loading')
  const isError =
    Boolean(connectionError) ||
    (isWireless ? wirelessSetupStatus === 'error' : wiredSetupStatus === 'error')

  const autoTriggeredRef = useRef(false)

  useEffect(() => {
    if (!isUsbDetected) {
      autoTriggeredRef.current = false
      return
    }
    if (!isWireless && !isBusy && !isError && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true
      void checkDevices().then((ok) => {
        if (ok) onSuccess()
      })
    }
  }, [isWireless, isUsbDetected, isBusy, isError, checkDevices, onSuccess])

  const handleStartSetup = async () => {
    const ok = await (manual
      ? connectManual(address.trim())
      : isWireless
        ? setupWireless()
        : checkDevices())
    if (ok) onSuccess()
  }

  const baseSteps = isWireless
    ? setupSteps
    : setupSteps.filter((s) => s.id === 'usb' || s.id === 'authorized' || s.id === 'pico')

  const displaySteps = baseSteps.map((s) => {
    if (
      isUsbDetected &&
      s.state === 'idle' &&
      (s.id === 'usb' || s.id === 'authorized' || s.id === 'pico')
    ) {
      return { ...s, state: 'ok' as const }
    }
    return s
  })

  return (
    <form
      className='flex-1 min-h-0 flex flex-col justify-between px-5 pt-3.5 pb-2 animate-fadeIn overflow-y-auto custom-scrollbar'
      onSubmit={(event) => {
        event.preventDefault()
        void handleStartSetup()
      }}
    >
      <div>
        <StepIndicator currentStep='prepare' />

        <div className='mt-4 mb-5 text-center'>
          <h2 className='text-lg font-bold text-[var(--app-text)]'>
            {isWireless ? t('prepare_wireless_title') : t('prepare_wired_title')}
          </h2>
          <p className='mt-1 text-xs text-[var(--app-text-muted)]'>
            {manual
              ? t('manual_ip_desc')
              : isWireless
                ? t('prepare_wireless_desc')
                : t('prepare_wired_desc')}
          </p>
        </div>

        {!manual && (
          <div className='mb-4'>
            <SetupChecklist steps={displaySteps} />
          </div>
        )}

        {isError && (
          <div className='mb-4'>
            <ErrorCard
              error={connectionError}
              fallbackMessage={isWireless ? t('wireless_status_error') : t('wired_status_error')}
            />
          </div>
        )}

        {isWireless && (
          <div className='text-center my-2'>
            <button
              type='button'
              onClick={() => {
                resetSetup()
                setManual(!manual)
              }}
              aria-expanded={manual}
              disabled={isBusy}
              className='text-xs text-[var(--app-text-muted)] hover:text-[var(--app-text)] underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'
            >
              {t(manual ? 'btn_setup_wireless' : 'btn_connect_manual')}
            </button>
            {manual && (
              <label className='mt-3 grid gap-1 text-xs text-left'>
                {t('prompt_enter_ip')}
                <input
                  className='glass rounded-xl px-3 py-2 font-mono'
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  disabled={isBusy}
                  required
                  maxLength={21}
                  placeholder='192.168.1.20:5555'
                />
              </label>
            )}
          </div>
        )}
      </div>

      <div className='flex flex-col gap-2 pb-6 pt-2'>
        <Button
          type='submit'
          variant='Primary'
          disabled={!isTauri() || isBusy || (manual && !address.trim())}
          fullWidth
        >
          {isBusy
            ? isWireless
              ? t('wireless_status_loading')
              : t('wired_status_loading')
            : isError
              ? t('btn_try_again')
              : manual
                ? t('btn_connect')
                : isWireless
                  ? t('btn_setup_wireless')
                  : t('btn_check_devices')}
        </Button>

        <button
          type='button'
          onClick={onBack}
          disabled={isBusy}
          className='text-xs text-[var(--app-text-muted)] hover:text-[var(--app-text)] py-2 text-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'
        >
          {t('btn_back')}
        </button>
      </div>
    </form>
  )
}

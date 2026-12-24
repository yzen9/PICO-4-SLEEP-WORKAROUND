import { useEffect } from 'react'
import { Icon } from '@charcoal-ui/react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { isTauri } from '@tauri-apps/api/core'
import packageJson from '../../../package.json'
import { useAppContext } from '../../context/AppContext'

interface AppHeaderProps {
  onOpenSettings: () => void
}

export function AppHeader({ onOpenSettings }: AppHeaderProps) {
  const { t, runtime, settings } = useAppContext()
  const versionText = `v${packageJson.version}${import.meta.env.DEV ? '-dev' : ''}`
  const windowTitle = `${t('title')} ${versionText}`

  useEffect(() => {
    document.title = windowTitle
    if (isTauri()) void getCurrentWindow().setTitle(windowTitle)
  }, [windowTitle])

  const windowAction = (action: 'minimize' | 'close') => {
    void getCurrentWindow()[action]()
  }
  const light = 'w-3.5 h-3.5 rounded-full cursor-pointer hover:brightness-110'

  return (
    <header data-tauri-drag-region className='flex items-center justify-between h-11 px-4 shrink-0'>
      <span data-tauri-drag-region className='text-xs font-semibold flex-1'>
        {t('title')}
      </span>
      {isTauri() && (
        <>
          <button
            type='button'
            onClick={onOpenSettings}
            disabled={!settings.config || !runtime.ready || runtime.busy}
            aria-label={t('settings_title')}
            title={t('settings_title')}
            className='glass mr-4 p-1 rounded-full cursor-pointer flex'
          >
            <Icon name='24/Settings' />
          </button>
          <div className='flex gap-2'>
            <button
              type='button'
              aria-label={t('minimize')}
              onClick={() => windowAction('minimize')}
              className={`${light} bg-[#fdbc40]`}
            />
            <button
              type='button'
              aria-label={t('close')}
              onClick={() => windowAction('close')}
              className={`${light} bg-[#ff5f57]`}
            />
          </div>
        </>
      )}
    </header>
  )
}

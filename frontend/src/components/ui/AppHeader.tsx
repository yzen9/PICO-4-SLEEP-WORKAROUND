import { useEffect } from 'react'
import { Icon } from '@charcoal-ui/react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import packageJson from '../../../package.json'
import { useAppContext } from '../../context/AppContext'

interface AppHeaderProps {
  onOpenSettings: () => void
}

export function AppHeader({ onOpenSettings }: AppHeaderProps) {
  const { t } = useAppContext()
  const versionText = `v${packageJson.version}${import.meta.env.DEV ? '-dev' : ''}`
  const windowTitle = `${t('title')} ${versionText}`

  useEffect(() => {
    document.title = windowTitle
    try {
      void getCurrentWindow()
        .setTitle(windowTitle)
        .catch(() => {
          // Ignore when running outside Tauri webview
        })
    } catch {
      // Ignore when running outside Tauri webview
    }
  }, [windowTitle])

  const windowAction = (action: 'minimize' | 'close') => {
    void getCurrentWindow()[action]()
  }
  const light = 'w-3.5 h-3.5 rounded-full cursor-pointer hover:brightness-110'

  return (
    <header data-tauri-drag-region className='flex items-center justify-between h-11 px-4 shrink-0'>
      <span data-tauri-drag-region className='text-xs font-semibold flex-1'>
        Pico 4 Sleep Workaround
      </span>
      <button
        type='button'
        onClick={onOpenSettings}
        aria-label={t('settings_title')}
        title={t('settings_title')}
        className='glass mr-4 p-1 rounded-full cursor-pointer flex'
      >
        <Icon name='24/Settings' />
      </button>
      <div className='flex gap-2'>
        <button
          type='button'
          aria-label='Minimize'
          onClick={() => windowAction('minimize')}
          className={`${light} bg-[#fdbc40]`}
        />
        <button
          type='button'
          aria-label='Close'
          onClick={() => windowAction('close')}
          className={`${light} bg-[#ff5f57]`}
        />
      </div>
    </header>
  )
}

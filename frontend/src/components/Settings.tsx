import { Button, Checkbox } from '@charcoal-ui/react'
import { useState } from 'react'
import { useAppContext } from '../context/AppContext'
import { toAppError, type AppError } from '../lib/errors'
import { ErrorCard } from './ErrorCard'

export function Settings({ onClose }: { onClose: () => void }) {
  const {
    t,
    i18n,
    changeLanguage,
    dimAfterHours,
    keepAwakeInterval,
    isDebug,
    toggleDebugMode,
    theme,
    setTheme,
    options,
    updateOptions,
    isRunning,
  } = useAppContext()
  const [pending, setPending] = useState(options)
  const [debug, setDebug] = useState(isDebug)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<AppError | null>(null)
  const field =
    'w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-sm font-normal'

  const apply = async (form: HTMLFormElement) => {
    const data = new FormData(form)
    const appearance = data.get('theme')
    const language = data.get('language')
    setSaving(true)
    setError(null)
    try {
      await updateOptions({
        ...pending,
        dim_delay_hours: Number(data.get('dim_delay_hours')),
        keep_awake_interval_secs: Number(data.get('keep_awake_interval_secs')),
        auto_stop_hours: Number(data.get('auto_stop_hours')),
      })
      if (debug !== isDebug) await toggleDebugMode(debug)
      if (language === 'en' || language === 'ja') changeLanguage(language)
      if (appearance === 'light' || appearance === 'dark' || appearance === 'system')
        setTheme(appearance)
      onClose()
    } catch (e) {
      setError(toAppError(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void apply(event.currentTarget)
      }}
    >
      <fieldset disabled={saving} className='flex flex-col gap-5 text-sm font-semibold'>
        <label className='grid gap-1'>
          {t('language_label')}
          <select className={field} name='language' defaultValue={i18n.resolvedLanguage}>
            <option value='ja'>日本語</option>
            <option value='en'>English</option>
          </select>
        </label>
        <label className='grid gap-1'>
          {t('theme_label')}
          <select className={field} name='theme' defaultValue={theme}>
            {(['light', 'dark', 'system'] as const).map((value) => (
              <option key={value} value={value}>
                {t(`theme_${value}`)}
              </option>
            ))}
          </select>
        </label>
        {isRunning && <p className='text-xs'>{t('timers_next_session')}</p>}
        {(
          [
            ['dim_delay_hours', 'dim_setting', dimAfterHours],
            ['keep_awake_interval_secs', 'keep_awake_interval', keepAwakeInterval],
            ['auto_stop_hours', 'auto_stop', options.auto_stop_hours],
          ] as const
        ).map(([name, label, value]) => {
          const seconds = name === 'keep_awake_interval_secs'
          return (
            <label key={name} className='grid gap-1'>
              {t(`${label}_label`)}
              <input
                className={field}
                name={name}
                type='number'
                required
                defaultValue={value}
                min={seconds ? 1 : 0}
                max={seconds ? 3600 : 168}
                step={seconds ? 1 : 'any'}
              />
              <span className='text-xs font-normal text-[var(--app-text-muted)]'>
                {t(`${label}_note`)}
              </span>
            </label>
          )
        })}
        {(['auto_start', 'close_to_tray'] as const).map((key) => (
          <Checkbox
            key={key}
            checked={pending[key]}
            onChange={(value) => setPending({ ...pending, [key]: value })}
          >
            {t(key)}
          </Checkbox>
        ))}
        <Checkbox checked={debug} onChange={setDebug}>
          {t('debug_mode')}
        </Checkbox>
        {error && <ErrorCard error={error} />}
        <div className='flex flex-col gap-3 border-t border-[var(--app-border)] pt-4'>
          <Button type='submit' variant='Primary' disabled={saving} fullWidth>
            {t('btn_apply_changes')}
          </Button>
          <Button type='button' onClick={onClose} variant='Default' disabled={saving} fullWidth>
            {t('cancel')}
          </Button>
        </div>
      </fieldset>
    </form>
  )
}

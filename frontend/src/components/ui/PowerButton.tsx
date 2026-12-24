import { useAppContext } from '../../context/AppContext'

interface PowerButtonProps {
  isRunning: boolean
  onClick: () => void
  disabled?: boolean
}

export function PowerButton({ isRunning, onClick, disabled }: PowerButtonProps) {
  const { t } = useAppContext()

  return (
    <div className='flex flex-col items-center justify-center my-3'>
      <button
        type='button'
        onClick={onClick}
        disabled={disabled}
        aria-label={isRunning ? t('btn_stop_keep_alive') : t('btn_start_keep_alive')}
        className={`w-44 h-44 rounded-full flex flex-col items-center justify-center transition-all select-none active:scale-95 ${
          disabled
            ? 'glass opacity-50 cursor-not-allowed'
            : isRunning
              ? 'glass !border-4 !border-brand text-brand animate-glow cursor-pointer'
              : 'bg-brand hover:bg-brand-hover shadow-xl cursor-pointer'
        }`}
      >
        <div className='mb-2'>
          {isRunning ? (
            <svg className='w-10 h-10' viewBox='0 0 24 24' fill='currentColor'>
              <path d='M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z' />
            </svg>
          ) : (
            <svg className='w-10 h-10 ml-1' viewBox='0 0 24 24' fill='currentColor'>
              <path d='M8 5v14l11-7z' />
            </svg>
          )}
        </div>

        <span className='text-xl font-bold leading-none'>
          {isRunning ? t('status_running') : t('power_btn_start')}
        </span>
        <span className='text-[11px] mt-1.5 opacity-80 font-medium'>
          {isRunning ? t('power_btn_tap_to_stop') : t('power_btn_tap_to_start')}
        </span>
      </button>
    </div>
  )
}

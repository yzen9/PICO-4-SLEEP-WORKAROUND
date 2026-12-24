import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

interface SheetProps {
  title: string
  isOpen: boolean
  onClose: () => void
  children: ReactNode
}

export function Sheet({ title, isOpen, onClose, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { t } = useTranslation()
  useEffect(() => {
    const element = dialog.current
    if (!isOpen || !element) return
    element.showModal()
    return () => element.close()
  }, [isOpen])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={onClose}
      className='fixed inset-0 w-full max-w-none max-h-none h-full bg-transparent p-3 backdrop:bg-black/40 backdrop:backdrop-blur-xs open:flex flex-col justify-end'
    >
      {isOpen && (
        <div className='glass !bg-[var(--app-sheet)] text-[var(--app-text)] rounded-3xl max-h-[85vh] flex flex-col overflow-hidden animate-fadeIn'>
          <div className='flex items-center justify-between px-5 py-3.5 border-b border-[var(--app-border)]'>
            <h2 id={titleId} className='text-sm font-bold'>
              {title}
            </h2>
            <button
              type='button'
              aria-label={t('close')}
              onClick={onClose}
              className='p-1 rounded-md text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer text-sm font-bold'
            >
              ✕
            </button>
          </div>
          <div className='flex-1 overflow-y-auto p-5 custom-scrollbar'>{children}</div>
        </div>
      )}
    </dialog>
  )
}

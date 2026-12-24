import type { ReactNode } from 'react'

interface ChoiceCardProps {
  selected: boolean
  onClick: () => void
  icon: ReactNode
  title: string
  description: string
  badge?: string
}

export function ChoiceCard({
  selected,
  onClick,
  icon,
  title,
  description,
  badge,
}: ChoiceCardProps) {
  return (
    <button
      type='button'
      onClick={onClick}
      className={`w-full text-left p-4 rounded-3xl transition-all cursor-pointer relative border ${
        selected
          ? 'glass !border-brand ring-1 ring-brand/40'
          : 'glass hover:!border-brand/60'
      }`}
    >
      {badge && (
        <span className='absolute top-3.5 right-3.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-brand shadow-xs'>
          {badge}
        </span>
      )}

      <div className='flex items-start gap-3.5'>
        <div
          className={`p-2.5 rounded-lg shrink-0 ${
            selected
              ? 'bg-brand/10 text-brand'
              : 'bg-white/10 text-[var(--app-text-muted)]'
          }`}
        >
          {icon}
        </div>
        <div className='flex-1 pr-12'>
          <h3 className='text-sm font-bold text-[var(--app-text)] leading-snug'>{title}</h3>
          <p className='mt-1 text-xs text-[var(--app-text-muted)] leading-relaxed'>{description}</p>
        </div>
      </div>
    </button>
  )
}

import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { cn, Heading } from '../ui/primitives'

export type Stage = 'see' | 'understand' | 'simulate' | 'decide' | 'act' | 'verify' | 'learn'
export const STAGES: Stage[] = ['see', 'understand', 'simulate', 'decide', 'act', 'verify', 'learn']
const STAGE_HOME: Record<Stage, string> = {
  see: '/world',
  understand: '/risks',
  simulate: '/simulate',
  decide: '/decisions',
  act: '/actions',
  verify: '/outcomes',
  learn: '/learning',
}

export const ROUTE_STAGES: Record<string, Stage[]> = {
  '/': ['see'],
  '/world': ['see', 'understand'],
  '/cash-now': ['see', 'understand'],
  '/cash-ahead': ['understand'],
  '/drivers': ['understand'],
  '/risks': ['understand'],
  '/simulate': ['simulate'],
  '/optimize': ['simulate', 'decide'],
  '/decisions': ['decide'],
  '/actions': ['act'],
  '/outcomes': ['verify'],
  '/learning': ['learn'],
}

export function LoopIndicator({ compact }: { compact?: boolean }) {
  const { t } = useTranslation()
  const loc = useLocation()
  const nav = useNavigate()
  const active = ROUTE_STAGES[loc.pathname] ?? []
  return (
    <nav aria-label={t('loop.label')} className="flex items-center">
      {STAGES.map((s, i) => {
        const on = active.includes(s)
        return (
          <div key={s} className="flex items-center">
            {i > 0 && <span className={cn('h-px w-3 xl:w-5', on || active.includes(STAGES[i - 1]) ? 'bg-accent' : 'bg-line-strong')} aria-hidden />}
            <button
              type="button"
              onClick={() => nav(STAGE_HOME[s])}
              aria-current={on ? 'step' : undefined}
              className={cn('inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-2xs font-semibold uppercase tracking-wider transition-colors', on ? 'bg-accent text-on-accent' : 'text-ink-3 hover:bg-surface-2 hover:text-ink')}
            >
              <span className={cn('size-1.5 rounded-full', on ? 'bg-on-accent' : 'bg-line-strong')} />
              {!compact && t(`loop.${s}`)}
            </button>
          </div>
        )
      })}
    </nav>
  )
}

export function StageChips({ stages }: { stages: Stage[] }) {
  const { t } = useTranslation()
  return (
    <div className="flex items-center gap-1">
      {stages.map((s) => (
        <span key={s} className="rounded-full bg-accent-soft px-2 py-0.5 text-2xs font-semibold uppercase tracking-wider text-accent">
          {t(`loop.${s}`)}
        </span>
      ))}
    </div>
  )
}

export function PageHeader({ title, subtitle, actions, stages }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; stages?: Stage[] }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {stages && (
          <div className="mb-2">
            <StageChips stages={stages} />
          </div>
        )}
        <Heading level={1}>{title}</Heading>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}

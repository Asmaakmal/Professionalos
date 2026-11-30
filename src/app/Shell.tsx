import {
  BadgeCheck,
  Bot,
  Boxes,
  CalendarDays,
  ChartLine,
  Database,
  FlaskConical,
  Gavel,
  GitBranch,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Monitor,
  Moon,
  ScrollText,
  Settings,
  ShieldAlert,
  Sparkles,
  Sun,
  Target,
  TriangleAlert,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink, Outlet, useLocation } from 'react-router'
import { deterministicRuntime, routeIntent, type AgentReport } from '../agents'
import i18n from '../i18n'
import { useFmt } from '../i18n/format'
import { getBaseline, useDomain, usePrefs, useSim, useUi } from '../store'
import { Drawer, Toaster } from '../ui/overlays'
import { Badge, Button, cn, IconButton, Input, Select, Text } from '../ui/primitives'
import { AgentReportView } from './AgentReport'
import { LoopIndicator } from './loop'

type NavItem = { to: string; key: string; icon: ReactNode }
const I = 'size-4'
const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'see',
    items: [
      { to: '/', key: 'overview', icon: <LayoutDashboard className={I} /> },
      { to: '/world', key: 'world', icon: <Boxes className={I} /> },
      { to: '/cash-now', key: 'cash_now', icon: <CalendarDays className={I} /> },
    ],
  },
  {
    group: 'understand',
    items: [
      { to: '/cash-ahead', key: 'cash_ahead', icon: <ChartLine className={I} /> },
      { to: '/drivers', key: 'drivers', icon: <GitBranch className={I} /> },
      { to: '/risks', key: 'risks', icon: <ShieldAlert className={I} /> },
    ],
  },
  {
    group: 'simulate',
    items: [
      { to: '/simulate', key: 'simulate', icon: <FlaskConical className={I} /> },
      { to: '/optimize', key: 'optimize', icon: <Target className={I} /> },
    ],
  },
  {
    group: 'execute',
    items: [
      { to: '/decisions', key: 'decisions', icon: <Gavel className={I} /> },
      { to: '/actions', key: 'actions', icon: <Zap className={I} /> },
      { to: '/outcomes', key: 'outcomes', icon: <BadgeCheck className={I} /> },
      { to: '/learning', key: 'learning', icon: <GraduationCap className={I} /> },
    ],
  },
  {
    group: 'system',
    items: [
      { to: '/agents', key: 'agents', icon: <Bot className={I} /> },
      { to: '/audit', key: 'audit', icon: <ScrollText className={I} /> },
      { to: '/data', key: 'data', icon: <Database className={I} /> },
      { to: '/settings', key: 'settings', icon: <Settings className={I} /> },
    ],
  },
]

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 28 28" className="size-7" aria-hidden>
        <path d="M14 2 25 8.5v11L14 26 3 19.5v-11Z" fill="var(--color-accent)" />
        <path d="M14 2 25 8.5 14 15 3 8.5Z" fill="var(--color-accent-strong)" opacity=".55" />
        <path d="M14 15v11" stroke="var(--color-on-accent)" strokeWidth="1.4" opacity=".7" />
        <path d="M8.5 11.7 14 15l5.5-3.3" stroke="var(--color-on-accent)" strokeWidth="1.4" fill="none" />
      </svg>
      <span className="text-[0.95rem] font-semibold tracking-tight text-ink">Thirvive</span>
    </span>
  )
}

function Rail({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation()
  const state = useDomain((d) => d.state)
  const b = getBaseline(state)
  const pending = state.actions.filter((a) => a.status === 'pending_approval').length
  const breaches = b.risks.filter((r) => r.severity === 'breach').length
  const counts: Record<string, ReactNode> = {
    risks: breaches ? <Badge tone="breach">{breaches}</Badge> : null,
    actions: pending ? <Badge tone="watch">{pending}</Badge> : null,
  }
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center px-5">
        <Logo />
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4 pt-2">
        {NAV.map((g) => (
          <div key={g.group}>
            <p className="mb-1 px-2 text-2xs font-semibold uppercase tracking-[0.12em] text-ink-3">{t(`nav.group.${g.group}`)}</p>
            <ul className="space-y-0.5">
              {g.items.map((it) => (
                <li key={it.to}>
                  <NavLink
                    to={it.to}
                    end={it.to === '/'}
                    onClick={onNavigate}
                    className={({ isActive }) => cn('flex h-8 items-center gap-2.5 rounded-control px-2 text-sm transition-colors', isActive ? 'bg-surface font-medium text-ink shadow-card' : 'text-ink-2 hover:bg-surface/60 hover:text-ink')}
                  >
                    <span className="text-ink-3">{it.icon}</span>
                    <span className="flex-1 truncate">{t(`nav.${it.key}`)}</span>
                    {counts[it.key]}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-line px-5 py-3">
        <p className="text-2xs text-ink-3">{t('shell.engine_note')}</p>
      </div>
    </div>
  )
}

function TopBar() {
  const { t } = useTranslation()
  const f = useFmt()
  const prefs = usePrefs()
  const state = useDomain((d) => d.state)
  const viewScenarioId = useSim((s) => s.viewScenarioId)
  const setSim = useSim((s) => s.set)
  const ui = useUi()
  const ent = state.dataset.entity
  const themeNext = { system: 'light', light: 'dark', dark: 'system' } as const
  const ThemeIcon = prefs.theme === 'dark' ? Moon : prefs.theme === 'light' ? Sun : Monitor

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur lg:px-6">
      <IconButton label={t('shell.menu')} className="lg:hidden" onClick={() => ui.set({ navOpen: true })}>
        <Menu className="size-4" />
      </IconButton>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-ink">{f.locale === 'ar' ? ent.nameAr : ent.name}</p>
        <p className="truncate text-2xs text-ink-3">
          {f.locale === 'ar' ? ent.cityAr : ent.city} · {t('shell.as_of', { date: f.date(ent.asOf, 'long') })}
        </p>
      </div>
      <div className="mx-auto hidden md:block">
        <LoopIndicator compact={false} />
      </div>
      <div className="ms-auto flex items-center gap-1.5 md:ms-0">
        <Select aria-label={t('shell.scenario')} className="hidden h-8 w-40 text-xs xl:block" value={viewScenarioId ?? ''} onChange={(e) => setSim({ viewScenarioId: e.target.value || null })}>
          <option value="">{t('shell.baseline')}</option>
          {state.scenarios.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Select aria-label={t('shell.persona')} className="hidden h-8 w-36 text-xs sm:block" value={prefs.personaId} onChange={(e) => prefs.set({ personaId: e.target.value })}>
          {state.dataset.personas.map((p) => (
            <option key={p.id} value={p.id}>
              {(f.locale === 'ar' ? p.nameAr : p.name).split(' ')[0]} · {t(`role.${p.role}`)}
            </option>
          ))}
        </Select>
        <Button size="sm" variant="ghost" className="px-2 font-semibold" onClick={() => prefs.set({ locale: prefs.locale === 'en' ? 'ar' : 'en' })} aria-label={t('shell.language')}>
          {prefs.locale === 'en' ? 'ع' : 'EN'}
        </Button>
        <IconButton label={t(`shell.theme_${prefs.theme}`)} onClick={() => prefs.set({ theme: themeNext[prefs.theme] })}>
          <ThemeIcon className="size-4" />
        </IconButton>
        <IconButton label={prefs.sound ? t('shell.sound_on') : t('shell.sound_off')} active={prefs.sound} onClick={() => prefs.set({ sound: !prefs.sound })}>
          {prefs.sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
        </IconButton>
        <Button size="sm" variant="primary" icon={<Sparkles className="size-3.5" />} onClick={() => ui.set({ askOpen: true })}>
          {t('shell.ask')}
        </Button>
      </div>
    </header>
  )
}

function AskPanel() {
  const { t } = useTranslation()
  const ui = useUi()
  const { state, events } = useDomain()
  const [q, setQ] = useState('')
  const [report, setReport] = useState<AgentReport | null>(null)
  const ask = (question: string) => {
    if (!question.trim()) return
    const agent = routeIntent(question)
    setReport(deterministicRuntime.run(agent, { bundle: getBaseline(state), state, events }))
  }
  useEffect(() => {
    if (ui.askOpen && ui.askQuery) {
      setQ(ui.askQuery)
      ask(ui.askQuery)
      ui.set({ askQuery: '' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.askOpen])
  const suggestions = ['ask.s1', 'ask.s2', 'ask.s3', 'ask.s4']
  return (
    <Drawer open={ui.askOpen} onClose={() => ui.set({ askOpen: false })} title={t('ask.title')} subtitle={t('ask.subtitle')} width="lg">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          ask(q)
        }}
      >
        <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ask.placeholder')} aria-label={t('ask.placeholder')} />
        <Button type="submit" variant="primary" size="md">
          {t('ask.send')}
        </Button>
      </form>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {suggestions.map((s) => (
          <Button
            key={s}
            size="xs"
            variant="quiet"
            onClick={() => {
              setQ(t(s))
              ask(t(s))
            }}
          >
            {t(s)}
          </Button>
        ))}
      </div>
      <div className="mt-6">
        {report ? (
          <>
            <Text tone="faint" size="xs" className="mb-3">
              {t('ask.routed', { agent: t(`agent.${report.agent}.name`) })}
            </Text>
            <AgentReportView report={report} compact />
          </>
        ) : (
          <Text tone="faint" size="xs">
            {t('ask.empty')}
          </Text>
        )}
      </div>
    </Drawer>
  )
}

function IntegrityBanner() {
  const { t } = useTranslation()
  const integrity = useDomain((d) => d.integrity)
  const events = useDomain((d) => d.events)
  const reset = useDomain((d) => d.resetToSeed)
  if (integrity.ok && !integrity.storageCorrupt) return null
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(events, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'thirvive-audit-export.json'
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-breach/30 bg-breach-soft px-6 py-2.5 text-sm text-breach">
      <TriangleAlert className="size-4" />
      <span className="flex-1">{integrity.storageCorrupt ? t('integrity.storage') : t('integrity.chain', { seq: integrity.brokenAt ?? 0 })}</span>
      <Button size="xs" onClick={exportJson}>
        {t('integrity.export')}
      </Button>
      <Button size="xs" variant="danger" onClick={reset}>
        {t('integrity.reset')}
      </Button>
    </div>
  )
}

function usePreferencesEffects() {
  const theme = usePrefs((p) => p.theme)
  const locale = usePrefs((p) => p.locale)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && mq.matches))
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  useEffect(() => {
    void i18n.changeLanguage(locale)
    document.documentElement.lang = locale
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr'
    document.title = locale === 'ar' ? 'ثرايف · ذكاء القرار المالي' : 'Thirvive · Financial Decision Intelligence'
  }, [locale])
}

export default function Shell() {
  usePreferencesEffects()
  const ui = useUi()
  const loc = useLocation()
  const { t } = useTranslation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])
  const fullBleed = loc.pathname === '/world'
  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-60 border-e border-line bg-surface-2/60 lg:block">
        <Rail />
      </aside>
      <Drawer open={ui.navOpen} onClose={() => ui.set({ navOpen: false })} title={t('shell.menu')}>
        <Rail onNavigate={() => ui.set({ navOpen: false })} />
      </Drawer>
      <div className="lg:ps-60">
        <IntegrityBanner />
        <TopBar />
        <main className={cn(fullBleed ? '' : 'mx-auto max-w-[90rem] px-4 py-6 lg:px-8 lg:py-8')}>
          <Outlet />
        </main>
      </div>
      <AskPanel />
      <Toaster />
    </div>
  )
}

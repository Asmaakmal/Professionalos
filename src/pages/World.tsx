import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FlaskConical, Gavel, Pause, Play, X } from 'lucide-react'
import { PageHeader } from '../app/loop'
import { RiskCard, useRiskActions, useView } from '../app/widgets'
import type { CashItem, District, InCat, OutCat } from '../engine'
import { makeFxPath, toEgp } from '../engine/fx'
import { useFmt } from '../i18n/format'
import { playCue } from '../sound'
import { useDomain, usePrefs } from '../store'
import { Badge, Button, Card, cn, EmptyState, Eyebrow, IconButton, Money, Slider, Text } from '../ui/primitives'
import CashWorldScene, { DISTRICT_POS, hasWebGL, useReducedMotionPref, type DistrictDatum } from '../world/Scene'

type Zone = Exclude<District, 'treasury'>
const ZONES: Zone[] = ['receivables', 'pipeline', 'reserves', 'fx', 'payables', 'tax', 'payroll']
const ZONE_CATS: Record<
  Zone,
  {
    dir: 'in' | 'out' | 'none'
    cats: (InCat | OutCat)[]
  }
> = {
  receivables: { dir: 'in', cats: ['receivables', 'retainers'] },
  pipeline: { dir: 'in', cats: ['pipeline'] },
  payroll: { dir: 'out', cats: ['payroll', 'social'] },
  tax: { dir: 'out', cats: ['vat'] },
  payables: { dir: 'out', cats: ['vendors', 'rent', 'saas', 'capex', 'fees'] },
  fx: { dir: 'none', cats: [] },
  reserves: { dir: 'none', cats: [] },
}

const itemsFor = (z: Zone, items: CashItem[]) => (z === 'fx' ? items.filter((i) => i.currency !== 'EGP') : items.filter((i) => ZONE_CATS[z].dir === i.dir && ZONE_CATS[z].cats.includes(i.cat)))

function useDark() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    const ob = new MutationObserver(() => setDark(document.documentElement.classList.contains('dark')))
    ob.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })
    return () => ob.disconnect()
  }, [])
  return dark
}

/** 2D fallback when WebGL is unavailable. */
function FlatMap({ districts, selected, onSelect, closingLabel }: { districts: DistrictDatum[]; selected: District | null; onSelect: (d: District) => void; closingLabel: string }) {
  const { t } = useTranslation()
  return (
    <div className="relative size-full">
      <svg viewBox="-11 -11 22 22" className="size-full" role="img" aria-label={t('world.flat')}>
        {districts.map((d) => {
          const [x, z] = DISTRICT_POS[d.id as Zone]
          return d.dir !== 'none' ? <line key={`l-${d.id}`} x1={x} y1={z} x2={0} y2={0} className={d.dir === 'in' ? 'stroke-safe' : 'stroke-ink-3'} strokeWidth={0.08} strokeDasharray="0.3 0.25" /> : null
        })}
        <rect x={-1.6} y={-1.6} width={3.2} height={3.2} rx={0.4} className="fill-accent" />
        {districts.map((d) => {
          const [x, z] = DISTRICT_POS[d.id as Zone]
          return (
            <g key={d.id} onClick={() => onSelect(d.id)} className="cursor-pointer">
              <rect
                x={x - 1.6}
                y={z - 1.6}
                width={3.2}
                height={3.2}
                rx={0.35}
                className={cn(selected === d.id ? 'fill-accent-soft stroke-accent' : 'fill-surface stroke-line', d.risk && (d.risk.severity === 'breach' ? 'stroke-breach' : 'stroke-watch'))}
                strokeWidth={0.1}
              />
            </g>
          )
        })}
      </svg>
      {districts.map((d) => {
        const [x, z] = DISTRICT_POS[d.id as Zone]
        return (
          <button
            key={d.id}
            type="button"
            onClick={() => onSelect(d.id)}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-center"
            style={{
              left: `${((x + 11) / 22) * 100}%`,
              top: `${((z + 11) / 22) * 100}%`,
            }}
          >
            <span className="block text-2xs font-semibold text-ink">{d.label}</span>
            <span className="block text-2xs text-ink-3 tnum">{d.value}</span>
          </button>
        )
      })}
      <span className="pointer-events-none absolute start-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-2xs font-semibold text-on-accent rtl:translate-x-1/2">{closingLabel}</span>
    </div>
  )
}

export default function World() {
  const { t } = useTranslation()
  const f = useFmt()
  const ds = useDomain((d) => d.state.dataset)
  const locale = usePrefs((p) => p.locale)
  const { base, scen, scenarioName } = useView()
  const ra = useRiskActions()
  const dark = useDark()
  const reduced = useReducedMotionPref()
  const webgl = useMemo(hasWebGL, [])
  const [wk, setWk] = useState(base.now.minWeek)
  const [sel, setSel] = useState<District | null>(null)
  const [playing, setPlaying] = useState(false)

  useEffect(() => playCue('worldEnter'), [])
  useEffect(() => {
    if (!playing) return
    const id = window.setInterval(() => setWk((w) => (w + 1) % base.now.weeks.length), 1100)
    return () => window.clearInterval(id)
  }, [playing, base.now.weeks.length])

  const week = base.now.weeks[wk]
  const scale = Math.max(...base.now.weeks.map((w) => Math.abs(w.closing)), ds.policy.minCash, 1)

  const districts: DistrictDatum[] = useMemo(() => {
    const fx = makeFxPath(ds.fx)
    const reserves = ds.accounts.reduce((s, a) => s + toEgp(a.balance, a.currency, ds.entity.asOf, fx), 0)
    const horizon = base.now.weeks.slice(wk).flatMap((w) => w.items)
    return ZONES.map((z) => {
      const flow = itemsFor(z, week.items).reduce((s, i) => s + i.amount, 0)
      const amount = z === 'reserves' ? reserves : itemsFor(z, horizon).reduce((s, i) => s + i.amount, 0)
      const risk = base.risks.filter((r) => r.district === z).sort((a, b) => b.score - a.score)[0]
      return {
        id: z,
        amount,
        flow,
        dir: ZONE_CATS[z].dir,
        risk,
        label: t(`district.${z}`),
        value: f.money(z === 'reserves' ? amount : flow, { compact: true }),
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ds, base, wk, locale])

  const treasuryRisk = base.risks.find((r) => r.district === 'treasury')
  const selData = sel && sel !== 'treasury' ? districts.find((d) => d.id === sel) : null
  const selItems = sel === 'treasury' ? week.items : sel ? itemsFor(sel as Zone, week.items) : []
  const selRisks = sel ? base.risks.filter((r) => r.district === sel) : []
  const status = week.closing < ds.policy.minCash ? 'breach' : week.closing < ds.policy.minCash * 1.25 ? 'watch' : 'safe'

  return (
    <div>
      <PageHeader stages={['see', 'understand']} title={t('world.title')} subtitle={t('world.subtitle')} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card padded={false} className="relative overflow-hidden">
          <div className="relative h-[min(68vh,40rem)] min-h-96 bg-scene-ground">
            {webgl ? (
              <CashWorldScene
                week={week}
                minCash={ds.policy.minCash}
                scale={scale}
                districts={districts}
                selected={sel}
                onSelect={setSel}
                ghost={scen?.now.weeks[wk].closing}
                dark={dark}
                reduced={reduced}
                treasuryLabel={t('district.treasury')}
                treasuryValue={f.money(week.closing, { compact: true })}
              />
            ) : (
              <FlatMap districts={districts} selected={sel} onSelect={setSel} closingLabel={f.money(week.closing, { compact: true })} />
            )}
            <div className="pointer-events-none absolute start-4 top-4 rounded-lg border border-line bg-surface/95 px-3 py-2 shadow-card">
              <Eyebrow>
                {t('world.week_of', {
                  week: f.week(wk),
                  date: f.date(week.start, 'short'),
                })}
              </Eyebrow>
              <div className="mt-1 flex items-center gap-2">
                <Money value={week.closing} className="text-lg font-semibold text-ink" />
                <Badge tone={status} dot>
                  {t(`status.${status}`)}
                </Badge>
              </div>
              {scen && scenarioName && (
                <Text tone="faint" size="xs" className="mt-1">
                  {t('world.ghost', { name: scenarioName })}: <Money value={scen.now.weeks[wk].closing} />
                </Text>
              )}
            </div>
            <div className="pointer-events-none absolute end-4 top-4 hidden rounded-lg border border-line bg-surface/95 px-3 py-2 text-2xs text-ink-2 shadow-card sm:block">
              <p className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-safe" />
                {t('world.legend_in')}
              </p>
              <p className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-ink-3" />
                {t('world.legend_out')}
              </p>
              <p className="flex items-center gap-1.5">
                <span className="size-2 rotate-45 bg-breach" />
                {t('world.legend_risk')}
              </p>
              <p className="flex items-center gap-1.5">
                <span className="h-0.5 w-3 bg-breach" />
                {t('world.legend_min')}
              </p>
              {!webgl && <p className="mt-1 text-ink-3">{t('world.flat')}</p>}
            </div>
          </div>
          <div className="flex items-center gap-4 border-t border-line px-5 py-3">
            <IconButton label={playing ? t('world.pause') : t('world.play')} onClick={() => setPlaying((p) => !p)}>
              {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            </IconButton>
            <div className="flex-1">
              <Slider value={wk} min={0} max={base.now.weeks.length - 1} onChange={setWk} label={t('world.scrub')} display={f.week(wk)} />
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          {sel ? (
            <Card>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Eyebrow>{f.week(wk)}</Eyebrow>
                  <p className="mt-1 text-base font-semibold text-ink">{t(`district.${sel}`)}</p>
                  <Text tone="muted" size="xs">
                    {t(`district.${sel}_desc`)}
                  </Text>
                </div>
                <IconButton label={t('common.close')} onClick={() => setSel(null)}>
                  <X className="size-4" />
                </IconButton>
              </div>
              {selData && (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div>
                    <Eyebrow>{t('world.this_week')}</Eyebrow>
                    <Money value={selData.dir === 'out' ? -selData.flow : selData.flow} className="mt-1 block text-sm font-semibold" />
                  </div>
                  <div>
                    <Eyebrow>{selData.id === 'reserves' ? t('world.balance') : t('world.horizon')}</Eyebrow>
                    <Money value={selData.amount} className="mt-1 block text-sm font-semibold" />
                  </div>
                </div>
              )}
              <div className="mt-4">
                <Eyebrow>{t('world.items')}</Eyebrow>
                {selItems.length === 0 ? (
                  <Text tone="faint" size="xs" className="mt-2">
                    {t('world.no_items')}
                  </Text>
                ) : (
                  <ul className="mt-2 divide-y divide-line">
                    {[...selItems]
                      .sort((a, b) => b.amount - a.amount)
                      .slice(0, 8)
                      .map((i) => (
                        <li key={i.id} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                          <span className="min-w-0 truncate text-ink-2">
                            {t(`cat.${i.cat}`)} · {f.date(i.date, 'short')}
                          </span>
                          <Money value={i.dir === 'in' ? i.amount : -i.amount} className={i.dir === 'in' ? 'text-safe' : 'text-ink'} />
                        </li>
                      ))}
                  </ul>
                )}
              </div>
              {selRisks[0] && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" variant="primary" icon={<FlaskConical className="size-3.5" />} disabled={!selRisks[0].interventions.length} onClick={() => ra.simulate(selRisks[0].interventions.slice(0, 1).map((iv) => iv.lever))}>
                    {t('world.simulate')}
                  </Button>
                  <Button size="sm" icon={<Gavel className="size-3.5" />} onClick={() => ra.decide(selRisks[0])}>
                    {t('world.decide')}
                  </Button>
                </div>
              )}
            </Card>
          ) : (
            <EmptyState title={t('world.pick')} body={t('world.pick_body')} />
          )}
          {(sel ? selRisks : treasuryRisk ? [treasuryRisk] : []).map((r) => (
            <RiskCard key={r.id} risk={r} compact />
          ))}
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PageHeader } from '../app/loop'
import { useView } from '../app/widgets'
import { addDays, dow, IN_CATS, isWeekend, OUT_CATS, type CashWeek } from '../engine'
import { useFmt } from '../i18n/format'
import { C, CAT_BG, ChartTooltip, Legend, useChartAxes } from '../ui/charts'
import { Badge, Card, CardHeader, cn, Eyebrow, Money, Segmented, Table, TBody, TD, TH, THead, TR, Text } from '../ui/primitives'

function WeekCalendar({ week }: { week: CashWeek }) {
  const { t } = useTranslation()
  const f = useFmt()
  const days = Array.from({ length: 7 }, (_, i) => addDays(week.start, i))
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {days.map((d) => {
        const items = week.items.filter((it) => it.date === d)
        const inflow = items.filter((i) => i.dir === 'in').reduce((s, i) => s + i.amount, 0)
        const outflow = items.filter((i) => i.dir === 'out').reduce((s, i) => s + i.amount, 0)
        return (
          <div key={d} className={cn('min-h-24 rounded-lg border border-line p-2', isWeekend(d) ? 'border-dashed bg-surface-2' : 'bg-surface')}>
            <p className="text-2xs font-medium text-ink-3">{f.date(d, 'day')}</p>
            {isWeekend(d) && <p className="text-2xs text-ink-3">{t('cashnow.weekend')}</p>}
            {inflow > 0 && <Money value={inflow} sign className="mt-1 block text-xs font-medium text-safe" />}
            {outflow > 0 && <Money value={-outflow} className="block text-xs font-medium text-breach" />}
            <p className="mt-1 text-2xs text-ink-3">{items.length > 0 && t('cashnow.items', { n: items.length })}</p>
            <span className="sr-only">{dow(d)}</span>
          </div>
        )
      })}
    </div>
  )
}

export default function CashNow() {
  const { t } = useTranslation()
  const f = useFmt()
  const ax = useChartAxes()
  const { base, scen, scenarioName } = useView()
  const now = base.now
  const [sel, setSel] = useState(now.minWeek)
  const [mode, setMode] = useState<'summary' | 'detail'>('summary')
  const week = now.weeks[sel]

  const chartData = now.weeks.map((w, i) => ({ label: f.week(i), in: w.totalIn, out: -w.totalOut, closing: w.closing, scen: scen?.now.weeks[i].closing }))

  const rows: { key: string; label: string; get: (w: CashWeek) => number; strong?: boolean; tone?: 'in' | 'out' }[] = [
    { key: 'opening', label: t('cashnow.opening'), get: (w) => w.opening, strong: true },
    ...(mode === 'detail' ? IN_CATS.map((c) => ({ key: `in-${c}`, label: t(`cat.${c}`), get: (w: CashWeek) => w.inflows[c], tone: 'in' as const })) : []),
    { key: 'in', label: t('cashnow.total_in'), get: (w) => w.totalIn, strong: mode === 'detail', tone: 'in' },
    ...(mode === 'detail' ? OUT_CATS.map((c) => ({ key: `out-${c}`, label: t(`cat.${c}`), get: (w: CashWeek) => -w.outflows[c], tone: 'out' as const })) : []),
    { key: 'out', label: t('cashnow.total_out'), get: (w) => -w.totalOut, strong: mode === 'detail', tone: 'out' },
    { key: 'closing', label: t('cashnow.closing'), get: (w) => w.closing, strong: true },
    ...(scen ? [{ key: 'var', label: t('cashnow.variance', { name: scenarioName }), get: (w: CashWeek) => scen.now.weeks[w.index].closing - w.closing }] : []),
  ]

  return (
    <div>
      <PageHeader stages={['see', 'understand']} title={t('cashnow.title')} subtitle={t('cashnow.subtitle', { date: f.date(now.asOf, 'long') })} />

      <Card className="mb-6">
        <CardHeader title={t('cashnow.flows_title')} subtitle={t('cashnow.flows_sub')} />
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }} onClick={(e) => e?.activeTooltipIndex != null && setSel(Number(e.activeTooltipIndex))}>
              <CartesianGrid {...ax.grid} />
              <XAxis dataKey="label" {...ax.x} />
              <YAxis {...ax.y} />
              <ReferenceLine y={now.minCash} stroke={C.breach} strokeDasharray="4 4" />
              <ReferenceLine y={0} stroke={C.line} />
              <ReferenceLine x={f.week(sel)} stroke={C.ink3} />
              <Tooltip
                content={({ active, payload, label }) => {
                  const p = payload?.[0]?.payload
                  return (
                    <ChartTooltip
                      active={active}
                      label={label}
                      rows={
                        p
                          ? [
                              { name: t('cashnow.total_in'), value: f.money(p.in, { compact: true }), color: C.safe },
                              { name: t('cashnow.total_out'), value: f.money(p.out, { compact: true }), color: C.ink2 },
                              { name: t('cashnow.closing'), value: f.money(p.closing, { compact: true }), color: C.accent },
                            ]
                          : []
                      }
                    />
                  )
                }}
              />
              <Bar dataKey="in" fill={C.safe} radius={[3, 3, 0, 0]} maxBarSize={22} isAnimationActive={false} />
              <Bar dataKey="out" fill={C.ink3} radius={[0, 0, 3, 3]} maxBarSize={22} isAnimationActive={false} />
              <Line type="monotone" dataKey="closing" stroke={C.accent} strokeWidth={2.5} dot={{ r: 3, fill: C.accent }} isAnimationActive={false} />
              {scen && <Line type="monotone" dataKey="scen" stroke={C.info} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-2">
          <Legend
            items={[
              { label: t('cashnow.total_in'), color: C.safe },
              { label: t('cashnow.total_out'), color: C.ink3 },
              { label: t('cashnow.closing'), color: C.accent },
              { label: t('chart.min_cash'), color: C.breach, dashed: true },
              ...(scen ? [{ label: scenarioName ?? '', color: C.info, dashed: true }] : []),
            ]}
          />
        </div>
      </Card>

      <Card padded={false} className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4">
          <div>
            <p className="text-sm font-semibold text-ink">{t('cashnow.grid_title')}</p>
            <p className="text-xs text-ink-3">{t('cashnow.grid_sub')}</p>
          </div>
          <Segmented
            value={mode}
            onChange={setMode}
            items={[
              { value: 'summary', label: t('cashnow.summary') },
              { value: 'detail', label: t('cashnow.by_category') },
            ]}
          />
        </div>
        <Table className="mt-3">
          <THead>
            <tr>
              <TH className="sticky start-0 z-10 bg-surface">{t('cashnow.line')}</TH>
              {now.weeks.map((w) => (
                <TH key={w.index} align="end" className={cn('cursor-pointer', w.index === sel && 'text-ink', w.breach && 'text-breach')}>
                  <span onClick={() => setSel(w.index)}>
                    {f.week(w.index)}
                    <span className="block font-normal normal-case tracking-normal">{f.date(w.start)}</span>
                  </span>
                </TH>
              ))}
            </tr>
          </THead>
          <TBody>
            {rows.map((r) => (
              <TR key={r.key} className={r.strong ? 'bg-surface-2/40' : ''}>
                <TD className={cn('sticky start-0 z-10 whitespace-nowrap bg-surface', r.strong ? 'font-medium text-ink' : 'ps-6 text-ink-2')}>{r.label}</TD>
                {now.weeks.map((w) => {
                  const v = r.get(w)
                  return (
                    <TD key={w.index} align="end" className={cn('text-xs', w.index === sel && 'bg-accent-soft/40', r.key === 'closing' && w.breach && 'bg-breach-soft font-semibold text-breach', r.strong && 'font-medium', v === 0 && 'text-ink-3')}>
                      {v === 0 ? '—' : <Money value={v} className={r.key === 'var' ? (v > 0 ? 'text-safe' : 'text-breach') : ''} sign={r.key === 'var'} />}
                    </TD>
                  )
                })}
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_26rem]">
        <Card>
          <CardHeader
            eyebrow={t('cashnow.drill')}
            title={t('cashnow.week_title', { week: f.week(sel), from: f.date(week.start), to: f.date(week.end) })}
            actions={
              week.breach ? (
                <Badge tone="breach" dot>
                  {t('severity.breach')}
                </Badge>
              ) : (
                <Badge tone="safe" dot>
                  {t('cashnow.above_buffer')}
                </Badge>
              )
            }
          />
          <WeekCalendar week={week} />
          <Text tone="faint" size="xs" className="mt-3">
            {t('cashnow.calendar_note')}
          </Text>
        </Card>
        <Card padded={false}>
          <div className="px-5 pt-4">
            <Eyebrow>{t('cashnow.items_title')}</Eyebrow>
          </div>
          <ul className="mt-2 max-h-96 divide-y divide-line overflow-y-auto">
            {week.items.length === 0 && <li className="px-5 py-6 text-center text-xs text-ink-3">{t('cashnow.no_items')}</li>}
            {week.items.map((it) => (
              <li key={it.id} className="flex items-center gap-3 px-5 py-2.5">
                <span className={cn('size-2 shrink-0 rounded-full', CAT_BG[it.cat])} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-ink">
                    {t(it.labelKey)}
                    {it.ref ? <span className="ms-1.5 font-mono text-2xs text-ink-3">{it.ref}</span> : null}
                  </p>
                  <p className="text-2xs text-ink-3">
                    {f.date(it.date, 'day')} · {t(`cat.${it.cat}`)}
                    {it.currency === 'USD' && (
                      <>
                        {' '}
                        · <Money value={it.orig} currency="USD" />
                      </>
                    )}
                  </p>
                </div>
                <Money value={it.dir === 'in' ? it.amount : -it.amount} sign className={cn('text-sm font-medium', it.dir === 'in' ? 'text-safe' : 'text-ink')} />
              </li>
            ))}
          </ul>
        </Card>
      </div>
      {now.assumptions.length > 0 && (
        <Text tone="faint" size="xs" className="mt-4">
          {t('cashnow.fx_assumption', { n: now.assumptions.length })}
        </Text>
      )}
    </div>
  )
}

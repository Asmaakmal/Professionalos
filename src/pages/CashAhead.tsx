import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Clock, Landmark, TrendingUp, Wallet } from 'lucide-react'
import { PageHeader } from '../app/loop'
import { useView } from '../app/widgets'
import type { MonthRow } from '../engine'
import { useFmt } from '../i18n/format'
import { C, ChartTooltip, Legend, useChartAxes } from '../ui/charts'
import { Card, CardHeader, cn, Money, Segmented, Stat, Table, TBody, TD, TH, THead, TR, Text } from '../ui/primitives'

export default function CashAhead() {
  const { t } = useTranslation()
  const f = useFmt()
  const ax = useChartAxes()
  const { base, scen, scenarioName } = useView()
  const ahead = base.ahead
  const [view, setView] = useState<'pnl' | 'bridge'>('bridge')

  const data = useMemo(
    () =>
      ahead.months.map((m, i) => ({
        label: f.month(m.month),
        revenue: m.totalRevenue,
        costs: -m.totalCosts,
        closing: m.closing,
        scen: scen?.ahead.months[i].closing,
      })),
    [ahead, scen, f],
  )

  const rows: {
    key: string
    get: (m: MonthRow) => number
    strong?: boolean
    indent?: boolean
  }[] =
    view === 'pnl'
      ? [
          { key: 'retainers', get: (m) => m.revenue.retainers, indent: true },
          { key: 'projects', get: (m) => m.revenue.projects, indent: true },
          { key: 'pipeline', get: (m) => m.revenue.pipeline, indent: true },
          { key: 'revenue', get: (m) => m.totalRevenue, strong: true },
          { key: 'payroll', get: (m) => -m.costs.payroll, indent: true },
          { key: 'opex', get: (m) => -m.costs.opex, indent: true },
          { key: 'usd_costs', get: (m) => -m.costs.usdCosts, indent: true },
          { key: 'costs', get: (m) => -m.totalCosts, strong: true },
          { key: 'ebitda', get: (m) => m.ebitda, strong: true },
        ]
      : [
          { key: 'opening', get: (m) => m.opening, strong: true },
          { key: 'ebitda', get: (m) => m.ebitda },
          { key: 'ar_change', get: (m) => m.arChange, indent: true },
          { key: 'ap_change', get: (m) => m.apChange, indent: true },
          { key: 'financing', get: (m) => m.financing, indent: true },
          { key: 'capex', get: (m) => -m.capex, indent: true },
          { key: 'net_cash', get: (m) => m.netCash, strong: true },
          { key: 'closing', get: (m) => m.closing, strong: true },
        ]

  return (
    <div>
      <PageHeader stages={['understand']} title={t('ahead.title')} subtitle={t('ahead.subtitle')} />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <Stat
            icon={<Clock className="size-3.5" />}
            label={t('kpi.runway')}
            value={ahead.runwayMonths === null ? t('kpi.runway_beyond') : t('kpi.months', { n: f.num(ahead.runwayMonths, 1) })}
            sub={
              ahead.avgBurn > 0
                ? t('ahead.avg_burn', {
                    amount: f.money(ahead.avgBurn, { compact: true }),
                  })
                : t('ahead.cash_generative')
            }
          />
        </Card>
        <Card>
          <Stat
            icon={<TrendingUp className="size-3.5" />}
            label={t('ahead.revenue_12m')}
            value={<Money value={ahead.annualRevenue} />}
            sub={t('ahead.ebitda_margin', {
              pct: f.pct(ahead.annualEbitda / Math.max(1, ahead.annualRevenue), 1),
            })}
          />
        </Card>
        <Card>
          <Stat
            icon={<Wallet className="size-3.5" />}
            label={t('ahead.ending_cash')}
            value={<Money value={ahead.endingCash} />}
            sub={
              scen
                ? t('ahead.vs_scenario', {
                    amount: f.money(scen.ahead.endingCash - ahead.endingCash, {
                      compact: true,
                      sign: true,
                    }),
                  })
                : f.month(ahead.months[11].month)
            }
          />
        </Card>
        <Card>
          <Stat icon={<Landmark className="size-3.5" />} label={t('kpi.dso')} value={t('kpi.days', { n: ahead.dso })} sub={t('kpi.dpo', { n: ahead.dpo })} />
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader title={t('ahead.chart_title')} subtitle={scenarioName ? t('overview.runway_vs', { name: scenarioName }) : t('ahead.chart_sub')} />
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 0 }} stackOffset="sign">
              <CartesianGrid {...ax.grid} />
              <XAxis dataKey="label" {...ax.x} />
              <YAxis {...ax.y} />
              <ReferenceLine y={0} stroke={C.line} />
              <Tooltip
                content={({ active, payload, label }) => {
                  const p = payload?.[0]?.payload as (typeof data)[number] | undefined
                  return (
                    <ChartTooltip
                      active={active}
                      label={label}
                      rows={
                        p
                          ? [
                              {
                                name: t('ahead.row.revenue'),
                                value: f.money(p.revenue, { compact: true }),
                                color: C.safe,
                              },
                              {
                                name: t('ahead.row.costs'),
                                value: f.money(p.costs, { compact: true }),
                                color: C.ink3,
                              },
                              {
                                name: t('ahead.row.closing'),
                                value: f.money(p.closing, { compact: true }),
                                color: C.accent,
                              },
                              ...(p.scen !== undefined
                                ? [
                                    {
                                      name: scenarioName ?? t('chart.scenario'),
                                      value: f.money(p.scen, { compact: true }),
                                      color: C.info,
                                    },
                                  ]
                                : []),
                            ]
                          : []
                      }
                    />
                  )
                }}
              />
              <Bar dataKey="revenue" stackId="pl" fill={C.safe} fillOpacity={0.55} radius={[3, 3, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="costs" stackId="pl" fill={C.ink3} fillOpacity={0.35} radius={[0, 0, 3, 3]} isAnimationActive={false} />
              <Line type="monotone" dataKey="closing" stroke={C.accent} strokeWidth={2.5} dot={{ r: 2.5, fill: C.accent }} isAnimationActive={false} />
              {scen && <Line type="monotone" dataKey="scen" stroke={C.info} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-2">
          <Legend
            items={[
              { label: t('ahead.row.revenue'), color: C.safe },
              { label: t('ahead.row.costs'), color: C.ink3 },
              { label: t('ahead.row.closing'), color: C.accent },
              ...(scen
                ? [
                    {
                      label: scenarioName ?? t('chart.scenario'),
                      color: C.info,
                      dashed: true,
                    },
                  ]
                : []),
            ]}
          />
        </div>
      </Card>

      <Card padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
          <div>
            <p className="text-sm font-semibold text-ink">{view === 'pnl' ? t('ahead.pnl') : t('ahead.bridge')}</p>
            <Text tone="faint" size="xs">
              {view === 'pnl' ? t('ahead.pnl_sub') : t('ahead.bridge_sub')}
            </Text>
          </div>
          <Segmented
            label={t('ahead.view')}
            value={view}
            onChange={setView}
            items={[
              { value: 'bridge', label: t('ahead.bridge') },
              { value: 'pnl', label: t('ahead.pnl') },
            ]}
          />
        </div>
        <Table className="mt-4">
          <THead>
            <tr>
              <TH className="sticky start-0 bg-surface">{t('common.line')}</TH>
              {ahead.months.map((m) => (
                <TH key={m.month} align="end">
                  {f.month(m.month)}
                </TH>
              ))}
            </tr>
          </THead>
          <TBody>
            {rows.map((r) => (
              <TR key={r.key} className={cn(r.strong && 'bg-surface-2/50')}>
                <TD className={cn('sticky start-0 whitespace-nowrap bg-surface', r.strong ? 'font-semibold text-ink' : 'text-ink-2', r.indent && 'ps-6')}>{t(`ahead.row.${r.key}`)}</TD>
                {ahead.months.map((m) => {
                  const v = r.get(m)
                  return (
                    <TD key={m.month} align="end" className={cn('whitespace-nowrap text-xs', r.strong && 'font-semibold', r.key === 'closing' && m.closing < base.now.minCash && 'text-breach')}>
                      <Money value={v} />
                    </TD>
                  )
                })}
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </div>
  )
}

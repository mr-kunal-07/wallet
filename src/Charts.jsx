import { useState } from 'react'
import { Engraving } from './Engraving'
import { Wallet, ChartPie } from 'lucide-react'
import {
  expenseCategories,
  monthDate,
  monthLabel,
  money,
  preciseMoney,
} from './model'
import { Empty, MoneyFlow } from './ui'
import { LoadingAmount } from './Loading'

export function Balance({ balance, delayed, flow }) {
  const [integer, decimal] =
    balance === null ? [] : money(balance, 2).split('.')
  return (
    <section className="balance-card">
      <Engraving />
      <div className="balance-main">
        <div className="balance-label">
          <Wallet size={14} strokeWidth={1.7} /> Total balance
        </div>
        {balance !== null ? (
          <div className="balance-value">
            {integer}
            <span>.{decimal}</span>
          </div>
        ) : delayed ? (
          <p role="status">Balance unavailable</p>
        ) : (
          <LoadingAmount balance label="Loading balance…" />
        )}
        {balance !== null && delayed && (
          <p role="status">Showing last confirmed historical balance</p>
        )}
      </div>
      <div className="balance-foot">
        <MoneyFlow type="Income" value={flow.income} />
        <MoneyFlow type="Expenses" value={flow.expense} />
      </div>
    </section>
  )
}
function shortAxis(paise) {
  const rs = paise / 100
  if (rs >= 100000) return Number((rs / 100000).toFixed(1)) + 'L'
  if (rs >= 1000) return Number((rs / 1000).toFixed(1)) + 'k'
  return Number(rs.toFixed(2)).toString()
}
export function CashFlow({ points }) {
  const [active, setActive] = useState(null)
  const highest = Math.max(100, ...points.flatMap((p) => [p.income, p.expense]))
  const unit = 10 ** Math.floor(Math.log10(highest))
  const cap = Math.ceil(highest / (unit * 0.5)) * unit * 0.5
  const point = points.find((p) => p.key === active)
  return (
    <section className="panel cash-card">
      <div className="panel-top">
        <h2>Cash flow</h2>
        <span className="time-tag">Last 6 months</span>
      </div>
      {points.some((p) => p.income || p.expense) ? (
        <>
          <div className="legend">
            <span>
              <i style={{ background: 'var(--positive)' }} />
              Income
            </span>
            <span>
              <i style={{ background: 'var(--expense-chart)' }} />
              Expenses
            </span>
          </div>
          <div className="chart" aria-label="Monthly income and expenses">
            <div className="axis">
              {[cap, cap / 2, 0].map((v, i) => (
                <span key={i}>₹{shortAxis(v)}</span>
              ))}
            </div>
            <div className="plot">
              <div className="grid-lines">
                <i />
                <i />
                <i />
              </div>
              {points.map((p) => (
                <button
                  key={p.key}
                  className="bar-group"
                  onMouseEnter={() => setActive(p.key)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(p.key)}
                  onBlur={() => setActive(null)}
                  onClick={() => setActive(p.key)}
                  aria-label={
                    monthLabel(p.key) +
                    ', income ' +
                    preciseMoney(p.income) +
                    ', expenses ' +
                    preciseMoney(p.expense)
                  }
                >
                  <span className="bars">
                    <i style={{ height: (p.income / cap) * 100 + '%' }} />
                    <i style={{ height: (p.expense / cap) * 100 + '%' }} />
                  </span>
                  <small>
                    {monthDate(p.key).toLocaleString('en-IN', {
                      month: 'short',
                    })}
                  </small>
                </button>
              ))}
            </div>
            {point && (
              <div className="chart-tooltip">
                <b>{monthLabel(point.key, 'short')}</b>
                <span>Income {preciseMoney(point.income)}</span>
                <span>Expenses {preciseMoney(point.expense)}</span>
              </div>
            )}
          </div>
        </>
      ) : (
        <p className="chart-empty">
          No income or expenses in the last six months.
        </p>
      )}
    </section>
  )
}
export function Spending({ expenses }) {
  const groups = Object.entries(expenseCategories)
    .map(([name, style]) => ({
      name,
      color: style.color,
      value: expenses[name] ?? 0,
    }))
    .filter((g) => g.value)
    .sort((a, b) => b.value - a.value)
  const total = groups.reduce((s, g) => s + g.value, 0)
  let end = 0
  const segments = groups
    .map((g) => {
      const start = end
      end += (360 * g.value) / total
      return (
        g.color +
        ' ' +
        start +
        'deg ' +
        Math.max(start, end - Math.min(1.4, (end - start) * 0.1)) +
        'deg, var(--wallet-surface) ' +
        Math.max(start, end - Math.min(1.4, (end - start) * 0.1)) +
        'deg ' +
        end +
        'deg'
      )
    })
    .join(', ')
  return (
    <section className="panel spending">
      <div className="panel-top">
        <h2>Spending breakdown</h2>
        <ChartPie size={14} className="muted-icon" aria-hidden="true" />
      </div>
      {total ? (
        <>
          <div
            className="donut"
            role="img"
            aria-label={'Total spent ' + preciseMoney(total)}
            style={{
              background: 'conic-gradient(from -90deg, ' + segments + ')',
            }}
          >
            <div>
              <small>Total spent</small>
              <strong>{preciseMoney(total)}</strong>
            </div>
          </div>
          <div className="spend-list">
            {groups.map((g) => (
              <div key={g.name}>
                <i style={{ background: g.color }} />
                <span>{g.name}</span>
                <strong>{preciseMoney(g.value)}</strong>
                <small>{Math.round((100 * g.value) / total)}%</small>
              </div>
            ))}
          </div>
        </>
      ) : (
        <Empty title="No expenses yet">
          Your spending by category will appear here.
        </Empty>
      )}
    </section>
  )
}

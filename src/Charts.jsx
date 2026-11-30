import { useEffect, useRef, useState } from 'react'
import { Wallet, CircleArrowOutUpRight } from 'lucide-react'
import {
  expenseCategories,
  monthDate,
  monthLabel,
  money,
  offsetMonth,
  preciseMoney,
  totals,
} from './model'
import { Empty, MoneyFlow } from './ui'

export function Engraving() {
  const ref = useRef(null)
  useEffect(() => {
    const canvas = ref.current
    const draw = () => {
      const { width, height } = canvas.getBoundingClientRect()
      if (!width || !height) return
      const scale = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      const ctx = canvas.getContext('2d')
      ctx.scale(scale, scale)
      const r = Math.min(width * 0.55, height * 0.93)
      ctx.translate(width * 0.87, height * 0.38)
      ctx.rotate(-0.48)
      for (let n = 0; n < 49; n++) {
        const u = n / 48
        ctx.beginPath()
        for (let j = 0; j <= 300; j++) {
          const a = (j / 300) * Math.PI * 2
          const radius =
            r *
            (0.23 + u * 0.79) *
            (1 +
              0.16 * Math.sin(3 * a + u * 2.55) +
              0.09 * Math.cos(2 * a - u * 3.1))
          const x = Math.cos(a) * radius * 1.06 + 7 * Math.sin(u * 4)
          const y = Math.sin(a) * radius * 0.82 + 18 * Math.sin(u * 3)
          if (j === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.closePath()
        ctx.strokeStyle = 'rgba(170,211,255,' + (0.21 + u * 0.35) + ')'
        ctx.lineWidth = 0.83
        ctx.stroke()
      }
    }
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    draw()
    return () => observer.disconnect()
  }, [])
  return <canvas className="engraving" ref={ref} aria-hidden="true" />
}
export function Balance({ balance, flow }) {
  const [integer, decimal] = money(balance, 2).split('.')
  return (
    <section className="balance-card">
      <Engraving />
      <div className="balance-main">
        <div className="balance-label">
          <Wallet size={17} strokeWidth={1.7} /> Total balance
        </div>
        <div className="balance-value">
          {integer}
          <span>.{decimal}</span>
        </div>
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
export function CashFlow({ transactions, month }) {
  const [active, setActive] = useState(null)
  const points = Array.from({ length: 6 }, (_, i) => {
    const key = offsetMonth(month, i - 5)
    return {
      key,
      ...totals(transactions.filter((row) => row.date.startsWith(key))),
    }
  })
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
              <i style={{ background: 'var(--green)' }} />
              Income
            </span>
            <span>
              <i style={{ background: 'var(--peach)' }} />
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
export function Spending({ rows }) {
  const groups = Object.entries(expenseCategories)
    .map(([name, style]) => ({
      name,
      color: style.color,
      value: rows.reduce(
        (sum, r) =>
          sum + (r.type === 'expense' && r.category === name ? r.amount : 0),
        0,
      ),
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
        'deg, white ' +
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
        <CircleArrowOutUpRight size={17} className="muted-icon" />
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

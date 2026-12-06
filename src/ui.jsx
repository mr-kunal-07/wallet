import { useEffect, useRef, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Armchair,
  BriefcaseBusiness,
  CarFront,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Ellipsis,
  House,
  Laptop,
  ShoppingBag,
  ShoppingBasket,
  Tickets,
  WalletCards,
  X,
  Zap,
  CalendarDays,
} from 'lucide-react'
import {
  categories,
  currentMonth,
  dateLabel,
  monthDate,
  monthLabel,
  money,
  preciseMoney,
} from './model'

const icons = {
  basket: ShoppingBasket,
  coffee: Coffee,
  bag: ShoppingBag,
  house: House,
  car: CarFront,
  ticket: Tickets,
  bolt: Zap,
  dots: Ellipsis,
  briefcase: BriefcaseBusiness,
  laptop: Laptop,
}
export function Brand() {
  return (
    <div className="brand">
      <img src="/wallet.svg" alt="" width="36" height="36" />
      <span>
        Wallet<span className="brand-dot">.</span>
      </span>
    </div>
  )
}
export function CategoryIcon({ category, type = 'expense' }) {
  const meta = categories(type)[category]
  const Icon = icons[meta?.icon] || Armchair
  return (
    <span
      className="category-icon"
      style={{ background: meta?.tint, color: meta?.color }}
    >
      <Icon size={14} strokeWidth={1.8} />
    </span>
  )
}
export function Modal({ title, close, busy = false, children }) {
  const ref = useRef(null)
  const callback = useRef(close)
  callback.current = busy ? () => {} : close
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        callback.current()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const b = e.currentTarget.getBoundingClientRect()
          if (
            e.clientX < b.left ||
            e.clientX > b.right ||
            e.clientY < b.top ||
            e.clientY > b.bottom
          )
            callback.current()
        }
      }}
    >
      <div className="dialog-heading">
        <h2 id="dialog-title">{title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Close dialog"
          disabled={busy}
          onClick={close}
        >
          <X size={16} />
        </button>
      </div>
      <fieldset className="dialog-body" disabled={busy}>
        {children}
      </fieldset>
    </dialog>
  )
}
export function MonthPicker({ month, onChange }) {
  const [open, setOpen] = useState(false)
  const [year, setYear] = useState(Number(month.slice(0, 4)))
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const off = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false)
    }
    const escape = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        ref.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', off)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', off)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  function choose(value) {
    onChange(value)
    setOpen(false)
    ref.current?.querySelector('button')?.focus()
  }
  return (
    <div className="month-control" ref={ref}>
      <button
        className="button secondary"
        aria-expanded={open}
        onClick={() => {
          setYear(Number(month.slice(0, 4)))
          setOpen(!open)
        }}
      >
        <CalendarDays size={14} />
        {monthLabel(month, 'short')}
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="month-pop">
          <div className="year-nav">
            <button
              aria-label="Previous year"
              className="icon-button"
              onClick={() => setYear(year - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <strong>{year}</strong>
            <button
              aria-label="Next year"
              className="icon-button"
              onClick={() => setYear(year + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="month-grid">
            {Array.from({ length: 12 }, (_, i) => {
              const m = year + '-' + String(i + 1).padStart(2, '0')
              return (
                <button
                  key={m}
                  className={m === month ? 'selected' : ''}
                  onClick={() => choose(m)}
                >
                  {monthDate(m).toLocaleString('en-IN', { month: 'short' })}
                </button>
              )
            })}
          </div>
          <button className="this-month" onClick={() => choose(currentMonth())}>
            This month
          </button>
        </div>
      )}
    </div>
  )
}
export function Empty({ title, children, icon: Icon = WalletCards }) {
  return (
    <div className="empty">
      <span>
        <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
      </span>
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  )
}
export function TransactionRows({ rows, edit, full = false }) {
  return (
    <div className={'tx-table ' + (full ? 'full' : '')}>
      <div className="tx-line tx-head">
        <span>Transaction</span>
        <span>Category</span>
        <span>Date</span>
        <span>Amount</span>
      </div>
      {rows.map((row) => (
        <button
          className="tx-line tx-row"
          key={row.id}
          onClick={() => edit(row)}
          aria-label={'Edit ' + row.title + ', ' + preciseMoney(row.amount)}
        >
          <span className="tx-name">
            <CategoryIcon category={row.category} type={row.type} />
            <span className="tx-title">
              {row.title}
              <small>
                {row.category} · {dateLabel(row.date)}
              </small>
            </span>
          </span>
          <span className="tx-category">{row.category}</span>
          <span className="tx-date">{dateLabel(row.date)}</span>
          <strong className={'tx-amount ' + row.type}>
            {row.type === 'income' ? '+' : '−'}
            {preciseMoney(row.amount)}
          </strong>
        </button>
      ))}
    </div>
  )
}
export function MoneyFlow({ type, value }) {
  const Icon = type === 'Income' ? ArrowDownLeft : ArrowUpRight
  return (
    <div className="flow-stat">
      <span className={'flow-icon ' + type.toLowerCase()}>
        <Icon size={14} />
      </span>
      <div>
        <small>{type}</small>
        <strong>{money(value, value % 100 ? 2 : 0)}</strong>
      </div>
    </div>
  )
}

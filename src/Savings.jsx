import { useMemo, useState } from 'react'
import {
  ChartPie,
  ChevronDown,
  Landmark,
  Layers,
  ListFilter,
  Pencil,
  PiggyBank,
  Plus,
  TrendingUp,
  WalletCards,
} from 'lucide-react'
import { entryRef } from './database'
import { saveEntry } from './entries'
import { readAmount } from './amount'
import { dateLabel, localDate, preciseMoney } from './model'
import { Empty, Modal } from './ui'
import { AmountInput } from './AmountInput'
import { Actions, useSave } from './Forms'
import { LoadingAmount } from './Loading'

const kinds = {
  FD: { label: 'Fixed deposit (FD)', icon: Landmark },
  Fund: { label: 'Fund', icon: ChartPie },
  Investment: { label: 'Investment', icon: TrendingUp },
  BC: { label: 'BC', icon: WalletCards },
  Other: { label: 'Other', icon: Layers },
}

export function Savings({ uid, rows, notify, fullTotals, paging }) {
  const [kindFilter, setKindFilter] = useState('')
  const [adding, setAdding] = useState(false)
  const state = useSave((action) => {
    setAdding(false)
    notify('Savings entry ' + action)
  })

  function submit(event) {
    event.preventDefault()
    if (state.confirm) return
    const fields = new FormData(event.currentTarget)
    state.run(() => {
      const name = String(fields.get('name')).trim()
      if (!name) throw new Error('Enter a name.')
      return saveEntry(
        entryRef(uid, 'savings', adding.id),
        adding.id ? adding : null,
        {
          name,
          amount: readAmount(fields),
          kind: String(fields.get('kind')),
          date: String(fields.get('date')),
        },
      )
    })
  }
  const shown = rows.filter((row) => !kindFilter || row.kind === kindFilter)
  const loadedTotal = useMemo(
    () => rows.reduce((sum, row) => sum + row.amount, 0),
    [rows],
  )
  const total = fullTotals ? fullTotals.totals?.total : loadedTotal
  return (
    <div className="savings-ledger">
      <div className="panel savings-toolbar">
        <div className="savings-total">
          <span className="savings-icon">
            <PiggyBank size={14} aria-hidden="true" />
          </span>
          <div>
            <small>Total placed</small>
            <strong className="tone-savings">
              {total != null ? (
                preciseMoney(total)
              ) : fullTotals?.error || paging.disabled ? (
                '—'
              ) : (
                <LoadingAmount label="Loading savings total…" />
              )}
            </strong>
          </div>
        </div>
        <button
          className="button primary"
          onClick={() => {
            state.reset()
            setAdding({})
          }}
        >
          <Plus size={14} aria-hidden="true" />
          Add savings
        </button>
        {rows.length > 0 && (
          <label className="ledger-filter savings-filter">
            <ListFilter size={14} aria-hidden="true" />
            <select
              aria-label="Filter savings by type"
              value={kindFilter}
              onChange={(event) => setKindFilter(event.target.value)}
            >
              <option value="">All savings</option>
              {Object.entries(kinds).map(([id, { label }]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {fullTotals?.error && (
        <p role="status">Live totals are temporarily unavailable.</p>
      )}
      {rows.length > 0 && !shown.length && (
        <p role="status" className="panel ledger-empty">
          {paging.more
            ? 'No savings of this type in the loaded records.'
            : 'No savings of this type.'}
        </p>
      )}
      {!rows.length && (
        <section className="panel">
          <Empty title="No savings entries" icon={PiggyBank}>
            Add an FD, fund, investment, or BC.
          </Empty>
        </section>
      )}
      {shown.length > 0 && (
        <ul
          className="panel savings-list"
          role="list"
          aria-label="Savings entries"
        >
          {shown.map((row) => {
            const { icon: KindIcon, label } = kinds[row.kind] ?? kinds.Other
            return (
              <li className="savings-record" key={row.id}>
                <span className="savings-icon">
                  <KindIcon size={14} aria-hidden="true" />
                </span>
                <div className="savings-record-details">
                  <h2>{row.name}</h2>
                  <p>
                    {label} · {dateLabel(row.date, true)}
                  </p>
                </div>
                <strong className="tone-savings">
                  {preciseMoney(row.amount)}
                </strong>
                <button
                  className="icon-button savings-edit"
                  aria-label={'Edit savings: ' + row.name}
                  onClick={() => {
                    state.reset()
                    setAdding(row)
                  }}
                >
                  <Pencil size={14} aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {paging.more && (
        <button
          className="button secondary"
          disabled={paging.pending || paging.disabled}
          onClick={paging.load}
        >
          <ChevronDown size={16} aria-hidden="true" />
          {paging.pending ? 'Loading more…' : 'Load more entries'}
        </button>
      )}
      {adding && (
        <Modal
          title={adding.id ? 'Edit savings' : 'Add savings'}
          busy={state.busy}
          close={() => {
            state.reset()
            setAdding(false)
          }}
        >
          <form onSubmit={submit}>
            <label>
              Name
              <input
                name="name"
                defaultValue={adding.name}
                required
                maxLength={80}
              />
            </label>
            <div className="form-grid">
              <label>
                Type
                <select name="kind" defaultValue={adding.kind}>
                  {Object.entries(kinds).map(([id, { label }]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Date
                <input
                  name="date"
                  type="date"
                  min="1900-01-01"
                  max={localDate()}
                  defaultValue={adding.date || localDate()}
                  required
                />
              </label>
            </div>
            <AmountInput amount={adding.amount} />
            <Actions
              state={state}
              edit={!!adding.id}
              label="savings entry"
              remove={() =>
                saveEntry(entryRef(uid, 'savings', adding.id), adding, null)
              }
            />
          </form>
        </Modal>
      )}
    </div>
  )
}

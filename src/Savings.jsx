import { useMemo, useState } from 'react'
import { entryRef } from './database'
import { saveEntry } from './entries'
import { readAmount } from './amount'
import { dateLabel, localDate, preciseMoney } from './model'
import { Empty, Modal } from './ui'
import { AmountInput } from './AmountInput'
import { Actions, useSave } from './Forms'

const kinds = {
  FD: 'Fixed deposit (FD)',
  Fund: 'Fund',
  Investment: 'Investment',
  BC: 'BC',
  Other: 'Other',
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
    <div className="udhari">
      <div className="panel ledger-summary">
        <div className="tone-savings">
          <small>Total placed</small>
          <br />
          <strong>{total == null ? '—' : preciseMoney(total)}</strong>
        </div>
        <button
          className="button primary"
          onClick={() => {
            state.reset()
            setAdding({})
          }}
        >
          Add savings
        </button>
      </div>
      {fullTotals && (fullTotals.error || total == null) && (
        <p role="status">
          {fullTotals.error
            ? 'Live totals are temporarily unavailable.'
            : 'Loading totals…'}
        </p>
      )}
      {rows.length > 0 && (
        <label className="ledger-filter">
          Type
          <select
            value={kindFilter}
            onChange={(event) => setKindFilter(event.target.value)}
          >
            <option value="">All savings</option>
            {Object.entries(kinds).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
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
          <Empty title="No savings entries">
            Add an FD, fund, investment, or BC.
          </Empty>
        </section>
      )}
      {shown.map((row) => (
        <section className="panel udhari-record" key={row.id}>
          <div className="panel-top">
            <h2>{row.name}</h2>
            <strong className="tone-savings">{preciseMoney(row.amount)}</strong>
          </div>
          <p>
            {kinds[row.kind]} · {dateLabel(row.date, true)}
          </p>
          <button
            className="button secondary"
            aria-label={'Edit savings: ' + row.name}
            onClick={() => {
              state.reset()
              setAdding(row)
            }}
          >
            Edit
          </button>
        </section>
      ))}
      {paging.more && (
        <button
          className="button secondary"
          disabled={paging.pending || paging.disabled}
          onClick={paging.load}
        >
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
            <label>
              Type
              <select name="kind" defaultValue={adding.kind}>
                {Object.entries(kinds).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <AmountInput amount={adding.amount} />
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

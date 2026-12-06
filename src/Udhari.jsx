import { useMemo, useState } from 'react'
import {
  Check,
  ChevronDown,
  HandCoins,
  ListFilter,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { entryRef } from './database'
import { recordRepayment, saveEntry } from './entries'
import { readAmount, maxPaise } from './amount'
import { dateLabel, localDate, preciseMoney } from './model'
import { Empty, Modal } from './ui'
import { Actions, useSave } from './Forms'
import { AmountInput } from './AmountInput'
import { LoadingAmount, PendingLabel } from './Loading'

export function Udhari({ uid, rows, notify, fullTotals, paging }) {
  const [filter, setFilter] = useState('all')
  const [form, setForm] = useState(null)
  const entry = form?.row
  const editing = form?.mode === 'edit'
  const repayment = form?.mode === 'repay'
  const completing = form?.mode === 'complete'
  const deleting = form?.mode === 'delete'
  const state = useSave((action) => {
    setForm(null)
    if (completing) notify('Udhari marked complete')
    else notify(repayment ? 'Repayment recorded' : 'Udhari entry ' + action)
  })

  function open(mode, row = {}) {
    state.reset()
    if (mode === 'delete') state.setConfirm(true)
    setForm({ mode, row, date: localDate() })
  }

  const remove = () => saveEntry(entryRef(uid, 'udhari', entry.id), entry, null)

  function submit(event) {
    event.preventDefault()
    if (state.confirm) return
    const fields = new FormData(event.currentTarget)
    state.run(() => {
      const amount = readAmount(fields, repayment ? entry.remaining : maxPaise)
      const date = String(fields.get('date'))
      const ref = entryRef(uid, 'udhari', entry.id)
      if (repayment) return recordRepayment(ref, entry, amount, date)

      const name = String(fields.get('name')).trim()
      if (!name) throw new Error('Enter a name.')
      const description = String(fields.get('description') ?? '').trim()
      const remaining = amount - (editing ? entry.amount - entry.remaining : 0)
      if (remaining < 0)
        throw new Error('Amount cannot be less than the total repaid.')
      return saveEntry(ref, editing ? entry : null, {
        name,
        amount,
        date,
        remaining,
        direction: String(fields.get('direction') ?? entry.direction),
        repayments: entry.repayments || [],
        ...(description || entry.description !== undefined
          ? { description }
          : {}),
      })
    })
  }

  const shown = rows.filter(
    (row) =>
      filter === 'all' ||
      (filter === 'settled'
        ? row.remaining === 0
        : row.direction === filter && row.remaining > 0),
  )
  const loadedTotals = useMemo(() => {
    const result = { lent: 0, borrowed: 0 }
    for (const row of rows) result[row.direction] += row.remaining
    return result
  }, [rows])
  const balances = fullTotals ? fullTotals.totals : loadedTotals
  const loadingBalances = !balances && !fullTotals?.error && !paging.disabled
  return (
    <div className="udhari">
      <div className="panel ledger-summary">
        <div className="tone-positive">
          <small>To collect</small>
          <br />
          <strong>
            {loadingBalances ? (
              <LoadingAmount label="Loading amount to collect…" />
            ) : balances ? (
              preciseMoney(balances.lent)
            ) : (
              '—'
            )}
          </strong>
        </div>
        <div className="tone-negative">
          <small>To repay</small>
          <br />
          <strong>
            {loadingBalances ? (
              <LoadingAmount label="Loading amount to repay…" />
            ) : balances ? (
              preciseMoney(balances.borrowed)
            ) : (
              '—'
            )}
          </strong>
        </div>
        <button className="button primary" onClick={() => open('add')}>
          <Plus size={14} aria-hidden="true" /> Add Udhari
        </button>
      </div>
      {fullTotals?.error && (
        <p role="status">Live totals are temporarily unavailable.</p>
      )}
      {rows.length > 0 && (
        <label className="ledger-filter">
          <ListFilter size={14} aria-hidden="true" />
          Show
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="all">All entries</option>
            <option value="lent">To collect</option>
            <option value="borrowed">To repay</option>
            <option value="settled">Settled</option>
          </select>
        </label>
      )}
      {rows.length > 0 && !shown.length && (
        <p role="status" className="panel ledger-empty">
          {paging.more
            ? 'No matching entries in the loaded records.'
            : 'No entries match this filter.'}
        </p>
      )}
      {rows.length === 0 && (
        <section className="panel">
          <Empty title="No udhari records">
            Add money lent or borrowed to track repayments.
          </Empty>
        </section>
      )}
      {shown.map((row) => (
        <section className="panel udhari-record" key={row.id}>
          <div className="panel-top">
            <h2>{row.name}</h2>
            <strong
              className={
                row.remaining === 0
                  ? 'udhari-settled'
                  : row.direction === 'lent'
                    ? 'tone-positive'
                    : 'tone-negative'
              }
            >
              {row.remaining === 0 ? (
                <>
                  <Check size={16} aria-hidden="true" /> Settled
                </>
              ) : (
                preciseMoney(row.remaining) + ' remaining'
              )}
            </strong>
          </div>
          <p>
            {row.direction === 'lent' ? 'Lent' : 'Borrowed'}{' '}
            {preciseMoney(row.amount)} · {dateLabel(row.date, true)}
          </p>
          {row.description && (
            <p className="udhari-description">{row.description}</p>
          )}
          {row.repayments.length > 0 && (
            <details className="ledger-history">
              <summary>
                Repayments ({row.repayments.length}) ·{' '}
                {preciseMoney(row.amount - row.remaining)}
              </summary>
              <ul aria-label="Repayment history">
                {row.repayments.map((item, index) => (
                  <li key={index}>
                    {dateLabel(item.date, true)} · {preciseMoney(item.amount)}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div className="udhari-entry-actions">
            <button
              className="button secondary"
              aria-label={'Edit Udhari: ' + row.name}
              onClick={() => open('edit', row)}
            >
              <Pencil size={14} aria-hidden="true" /> Edit
            </button>
            {row.remaining > 0 && (
              <>
                <button
                  className="button secondary"
                  onClick={() => open('repay', row)}
                >
                  <HandCoins size={14} aria-hidden="true" /> Record repayment
                </button>
                <button
                  className="button secondary"
                  onClick={() => open('complete', row)}
                >
                  <Check size={14} aria-hidden="true" /> Mark complete
                </button>
              </>
            )}
            <button
              type="button"
              className="button secondary udhari-delete-entry"
              aria-label={'Delete Udhari: ' + row.name}
              onClick={() => open('delete', row)}
            >
              <Trash2 size={14} aria-hidden="true" /> Delete
            </button>
          </div>
        </section>
      ))}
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
      {completing && (
        <Modal
          title="Mark Udhari complete?"
          busy={state.busy}
          close={() => setForm(null)}
        >
          <p className="dialog-intro">
            Record <strong>{preciseMoney(entry.remaining)}</strong> as{' '}
            {entry.direction === 'lent' ? 'received from' : 'paid to'}{' '}
            <strong>{entry.name}</strong> on {dateLabel(form.date, true)}? This
            settles the entry.
          </p>
          {state.err && (
            <p className="form-error" role="alert">
              {state.err}
            </p>
          )}
          <div className="form-actions">
            <button className="button secondary" onClick={() => setForm(null)}>
              <X size={16} aria-hidden="true" /> Cancel
            </button>
            <button
              className="button primary"
              onClick={() =>
                state.run(() =>
                  recordRepayment(
                    entryRef(uid, 'udhari', entry.id),
                    entry,
                    entry.remaining,
                    form.date,
                  ),
                )
              }
            >
              {state.busy ? (
                <PendingLabel>Saving…</PendingLabel>
              ) : (
                <>
                  <Check size={16} aria-hidden="true" /> Mark complete
                </>
              )}
            </button>
          </div>
        </Modal>
      )}
      {deleting && (
        <Modal
          title="Delete Udhari entry?"
          busy={state.busy}
          close={() => setForm(null)}
        >
          <Actions
            state={state}
            label="Udhari entry"
            remove={remove}
            confirmMessage={
              <>
                Delete <strong>{entry.name}</strong> and its repayment history?
                This action is permanent.
              </>
            }
            cancelDelete={() => setForm(null)}
          />
        </Modal>
      )}
      {entry && !completing && !deleting && (
        <Modal
          title={
            editing
              ? 'Edit Udhari'
              : repayment
                ? 'Record repayment'
                : 'Add Udhari'
          }
          busy={state.busy}
          close={() => setForm(null)}
        >
          <form onSubmit={submit}>
            {!repayment && (
              <>
                <label>
                  Person
                  <input
                    name="name"
                    defaultValue={entry.name}
                    required
                    maxLength={80}
                  />
                </label>
                <label>
                  Description (optional)
                  <textarea
                    name="description"
                    defaultValue={entry.description}
                    maxLength={240}
                    rows={2}
                    placeholder="What was this for?"
                  />
                </label>
                <label>
                  Type
                  <select
                    name="direction"
                    defaultValue={entry.direction}
                    disabled={editing && !!entry.repayments.length}
                  >
                    <option value="lent">Money lent</option>
                    <option value="borrowed">Money borrowed</option>
                  </select>
                </label>
              </>
            )}
            <AmountInput
              maximum={repayment ? entry.remaining : maxPaise}
              amount={editing ? entry.amount : undefined}
            />
            <label>
              Date
              <input
                name="date"
                type="date"
                min={repayment ? entry.date : '1900-01-01'}
                readOnly={editing && !!entry.repayments.length}
                max={localDate()}
                defaultValue={editing ? entry.date : form.date}
                required
              />
            </label>
            <Actions
              state={state}
              edit={editing}
              label={repayment ? 'repayment' : 'Udhari entry'}
              remove={remove}
            />
          </form>
        </Modal>
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'
import {
  addDoc,
  collection,
  doc,
  deleteDoc,
  onSnapshot,
  runTransaction,
} from 'firebase/firestore'
import { db } from './firebase'
import { dateLabel, localDate, preciseMoney } from './model'
import { Empty, Modal } from './ui'
import { Actions } from './Forms'
import { AmountInput } from './AmountInput'

export function Udhari({ uid }) {
  const [rows, setRows] = useState(null)
  const [filter, setFilter] = useState('all')
  const [failure, setFailure] = useState('')
  const [entry, setEntry] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const editing = entry?.mode === 'edit'
  const repayment = entry?.mode === 'repay'

  useEffect(
    () =>
      onSnapshot(
        collection(db, 'walletUsers', uid, 'udhari'),
        (snapshot) => {
          setRows(
            snapshot.docs
              .map((item) => ({ ...item.data(), id: item.id }))
              .sort((a, b) => b.date.localeCompare(a.date)),
          )
          setFailure('')
        },
        () =>
          setFailure(
            'Could not load Udhari from Firestore. Check your connection and live rules.',
          ),
      ),
    [uid],
  )

  function open(value) {
    setError('')
    setConfirm(false)
    setEntry(value)
  }

  async function submit(event) {
    event.preventDefault()
    if (busy || confirm) return
    const fields = new FormData(event.currentTarget)
    const amount = Math.round(Number(fields.get('amount')) * 100)
    const date = String(fields.get('date'))
    const description = String(fields.get('description') ?? '').trim()
    const notes = description || entry.description ? { description } : {}
    setBusy(true)
    setError('')
    try {
      if (!Number.isSafeInteger(amount) || amount <= 0)
        throw new Error('Enter a positive amount.')
      if (entry.id) {
        const ref = doc(db, 'walletUsers', uid, 'udhari', entry.id)
        await runTransaction(db, async (transaction) => {
          const snapshot = await transaction.get(ref)
          if (!snapshot.exists())
            throw new Error('This entry no longer exists.')
          const current = snapshot.data()
          if (editing) {
            const name = String(fields.get('name')).trim()
            const direction = String(fields.get('direction') ?? entry.direction)
            const remaining = amount - (current.amount - current.remaining)
            if (!name) throw new Error('Enter a name.')
            if (remaining < 0)
              throw new Error('Amount cannot be less than the total repaid.')
            if (
              current.repayments.length &&
              (date !== current.date || direction !== current.direction)
            )
              throw new Error('Date and type are fixed after a repayment.')
            transaction.update(ref, {
              name,
              ...notes,
              direction,
              date,
              amount,
              remaining,
            })
            return
          }
          if (amount > current.remaining)
            throw new Error('Repayment exceeds the remaining balance.')
          if (date < current.date)
            throw new Error('Repayment cannot be dated before the entry.')
          transaction.update(ref, {
            remaining: current.remaining - amount,
            repayments: [...current.repayments, { amount, date }],
          })
        })
      } else {
        const name = String(fields.get('name')).trim()
        if (!name) throw new Error('Enter a name.')
        await addDoc(collection(db, 'walletUsers', uid, 'udhari'), {
          name,
          ...notes,
          direction: String(fields.get('direction')),
          amount,
          date,
          remaining: amount,
          repayments: [],
        })
      }
      setEntry(null)
    } catch (err) {
      setError(
        err.code === 'permission-denied'
          ? 'Firestore denied the save. Check the live Udhari rules.'
          : err.message,
      )
    } finally {
      setBusy(false)
    }
  }

  async function remove(action) {
    setBusy(true)
    setError('')
    try {
      await action()
      setEntry(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (failure)
    return (
      <p className="failure" role="alert">
        {failure}
      </p>
    )
  if (!rows) return <p role="status">Loading Udhari…</p>
  const shown = rows.filter(
    (row) =>
      filter === 'all' ||
      (filter === 'settled'
        ? row.remaining === 0
        : row.direction === filter && row.remaining > 0),
  )
  return (
    <div className="udhari">
      <div className="panel ledger-summary">
        <div>
          <small>To collect</small>
          <br />
          <strong>
            {preciseMoney(
              rows.reduce(
                (sum, row) =>
                  sum + (row.direction === 'lent' ? row.remaining : 0),
                0,
              ),
            )}
          </strong>
        </div>
        <div>
          <small>To repay</small>
          <br />
          <strong>
            {preciseMoney(
              rows.reduce(
                (sum, row) =>
                  sum + (row.direction === 'borrowed' ? row.remaining : 0),
                0,
              ),
            )}
          </strong>
        </div>
        <button className="button primary" onClick={() => open({})}>
          Add Udhari
        </button>
      </div>
      {rows.length > 0 && (
        <label className="ledger-filter">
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
          No entries match this filter.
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
            <strong>
              {row.remaining
                ? preciseMoney(row.remaining) + ' remaining'
                : 'Settled'}
            </strong>
          </div>
          <p>
            {row.direction === 'lent' ? 'Lent' : 'Borrowed'}{' '}
            {preciseMoney(row.amount)} · {dateLabel(row.date)}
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
                    {dateLabel(item.date)} · {preciseMoney(item.amount)}
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div className="udhari-entry-actions">
            <button
              className="button secondary"
              aria-label={'Edit Udhari: ' + row.name}
              onClick={() => open({ ...row, mode: 'edit' })}
            >
              Edit
            </button>
            {row.remaining > 0 && (
              <button
                className="button secondary"
                onClick={() => open({ ...row, mode: 'repay' })}
              >
                Record repayment
              </button>
            )}
          </div>
        </section>
      ))}
      {entry && (
        <Modal
          title={
            editing
              ? 'Edit Udhari'
              : repayment
                ? 'Record repayment'
                : 'Add Udhari'
          }
          close={() => !busy && setEntry(null)}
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
              maximum={repayment ? entry.remaining : 99999999999}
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
                defaultValue={editing ? entry.date : localDate()}
                required
              />
            </label>
            <Actions
              state={{ err: error, busy, confirm, setConfirm, run: remove }}
              edit={editing}
              label={repayment ? 'repayment' : 'Udhari entry'}
              remove={() =>
                deleteDoc(doc(db, 'walletUsers', uid, 'udhari', entry.id))
              }
            />
          </form>
        </Modal>
      )}
    </div>
  )
}

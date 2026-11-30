import { useEffect, useState } from 'react'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  updateDoc,
} from 'firebase/firestore'
import { db } from './firebase'
import { dateLabel, localDate, preciseMoney } from './model'
import { Empty, Modal } from './ui'
import { Actions, useSave } from './Forms'

const kinds = {
  FD: 'Fixed deposit (FD)',
  Fund: 'Fund',
  Investment: 'Investment',
  BC: 'BC',
  Other: 'Other',
}

export function Savings({ uid }) {
  const [rows, setRows] = useState(null)
  const [kindFilter, setKindFilter] = useState('')
  const [failure, setFailure] = useState('')
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  const state = useSave(() => setAdding(false))

  useEffect(
    () =>
      onSnapshot(
        collection(db, 'walletUsers', uid, 'savings'),
        (snapshot) =>
          setRows(
            snapshot.docs
              .map((item) => ({ ...item.data(), id: item.id }))
              .sort((a, b) => b.date.localeCompare(a.date)),
          ),
        () =>
          setFailure(
            'Could not load Savings from Firestore. Check your connection and live rules.',
          ),
      ),
    [uid],
  )

  async function submit(event) {
    event.preventDefault()
    if (state.busy || state.confirm) return
    const fields = new FormData(event.currentTarget)
    const name = String(fields.get('name')).trim()
    const amount = Math.round(Number(fields.get('amount')) * 100)
    if (!name || !Number.isSafeInteger(amount) || amount <= 0) {
      setError('Enter a name and a positive amount.')
      return
    }
    setError('')
    const value = {
      name,
      amount,
      kind: String(fields.get('kind')),
      date: String(fields.get('date')),
    }
    state.run(() =>
      adding.id
        ? updateDoc(doc(db, 'walletUsers', uid, 'savings', adding.id), value)
        : addDoc(collection(db, 'walletUsers', uid, 'savings'), value),
    )
  }

  if (failure)
    return (
      <p role="alert" className="failure">
        {failure}
      </p>
    )
  if (!rows) return <p role="status">Loading Savings…</p>
  const shown = rows.filter((row) => !kindFilter || row.kind === kindFilter)
  return (
    <div className="udhari">
      <div className="panel ledger-summary">
        <div>
          <small>Total placed</small>
          <br />
          <strong>
            {preciseMoney(rows.reduce((sum, row) => sum + row.amount, 0))}
          </strong>
        </div>
        <button
          className="button primary"
          onClick={() => {
            setError('')
            setAdding({})
          }}
        >
          Add savings
        </button>
      </div>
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
          No savings of this type.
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
            <strong>{preciseMoney(row.amount)}</strong>
          </div>
          <p>
            {kinds[row.kind]} · {dateLabel(row.date)}
          </p>
          <button
            className="button secondary"
            aria-label={'Edit savings: ' + row.name}
            onClick={() => {
              setError('')
              setAdding(row)
            }}
          >
            Edit
          </button>
        </section>
      ))}
      {adding && (
        <Modal
          title={adding.id ? 'Edit savings' : 'Add savings'}
          close={() => {
            if (state.busy) return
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
            <label>
              Amount (₹)
              <input
                name="amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                max="999999999.99"
                step="0.01"
                defaultValue={adding.id ? adding.amount / 100 : undefined}
                required
              />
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
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <Actions
              state={state}
              edit={!!adding.id}
              label="savings entry"
              remove={() =>
                deleteDoc(doc(db, 'walletUsers', uid, 'savings', adding.id))
              }
            />
          </form>
        </Modal>
      )}
    </div>
  )
}

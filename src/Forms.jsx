import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Trash2 } from 'lucide-react'
import {
  categories,
  currentMonth,
  expenseCategories,
  localDate,
  monthLabel,
} from './model'
import { Modal } from './ui'

const message = (err) =>
  ({
    'permission-denied':
      'Firebase denied this change. Check your account and the deployed Firestore rules.',
  })[err.code] ||
  err.message ||
  'The change could not be saved. Please try again.'
function AmountInput({ amount }) {
  return (
    <label>
      Amount
      <div className="amount-input">
        <span>₹</span>
        <input
          name="amount"
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          max="999999999.99"
          placeholder="0.00"
          required
          defaultValue={amount ? amount / 100 : ''}
        />
      </div>
    </label>
  )
}
function readAmount(form) {
  const value = Math.round(Number(form.get('amount')) * 100)
  if (!Number.isSafeInteger(value) || value <= 0 || value > 99999999999)
    throw new Error('Enter a positive amount up to ₹99,99,99,999.99.')
  return value
}
export function useSave(close) {
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  async function run(action) {
    setBusy(true)
    setErr('')
    try {
      await action()
      setConfirm(false)
      close()
    } catch (error) {
      setErr(message(error))
    } finally {
      setBusy(false)
    }
  }
  function reset() {
    setErr('')
    setConfirm(false)
  }
  return { err, busy, confirm, setConfirm, run, reset }
}
export function Actions({ state, edit, remove, label }) {
  return (
    <>
      {state.err && (
        <p className="form-error" role="alert">
          {state.err}
        </p>
      )}
      {state.confirm ? (
        <div className="confirm-box">
          <p>Delete this {label}? This action is permanent.</p>
          <div>
            <button
              type="button"
              className="button secondary"
              disabled={state.busy}
              onClick={() => state.setConfirm(false)}
            >
              Keep {label}
            </button>
            <button
              type="button"
              className="button danger"
              disabled={state.busy}
              onClick={() => state.run(remove)}
            >
              Delete {label}
            </button>
          </div>
        </div>
      ) : (
        <div className="form-actions">
          {edit && (
            <button
              type="button"
              className="icon-button delete-btn"
              aria-label={'Delete ' + label}
              disabled={state.busy}
              onClick={() => state.setConfirm(true)}
            >
              <Trash2 size={18} />
            </button>
          )}
          <button className="button primary" disabled={state.busy}>
            {state.busy ? 'Saving…' : 'Save ' + label}
          </button>
        </div>
      )}
    </>
  )
}
export function TransactionForm({ row, month, write, close }) {
  const [type, setType] = useState(row?.type || 'expense')
  const [category, setCategory] = useState(row?.category || 'Groceries')
  const state = useSave(close)
  function switchType(value) {
    setType(value)
    setCategory(Object.keys(categories(value))[0])
  }
  function submit(e) {
    e.preventDefault()
    if (state.confirm || state.busy) return
    const form = new FormData(e.currentTarget)
    state.run(() => {
      const title = String(form.get('title')).trim()
      if (!title) throw new Error('Enter a description for the transaction.')
      return write('transactions', row?.id || crypto.randomUUID(), {
        title,
        amount: readAmount(form),
        date: String(form.get('date')),
        type,
        category,
        createdAt: row?.createdAt ?? Date.now(),
      })
    })
  }
  return (
    <Modal
      title={row ? 'Edit transaction' : 'Add transaction'}
      close={() => !state.busy && close()}
    >
      <div className="segmented">
        <button
          aria-pressed={type === 'expense'}
          onClick={() => switchType('expense')}
        >
          <ArrowUpRight size={16} />
          Expense
        </button>
        <button
          aria-pressed={type === 'income'}
          onClick={() => switchType('income')}
        >
          <ArrowDownLeft size={16} />
          Income
        </button>
      </div>
      <form onSubmit={submit}>
        <AmountInput amount={row?.amount} />
        <label>
          Description
          <input
            name="title"
            placeholder={
              type === 'expense'
                ? 'e.g. Weekly groceries'
                : 'e.g. Monthly salary'
            }
            maxLength={80}
            defaultValue={row?.title}
            required
          />
        </label>
        <div className="form-grid">
          <label>
            Category
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {Object.keys(categories(type)).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Date
            <input
              type="date"
              name="date"
              min="1900-01-01"
              max="9999-12-31"
              defaultValue={
                row?.date ||
                (month === currentMonth() ? localDate() : month + '-01')
              }
              required
            />
          </label>
        </div>
        <Actions
          state={state}
          edit={!!row}
          remove={() => write('transactions', row.id, null)}
          label="transaction"
        />
      </form>
    </Modal>
  )
}
export function BudgetForm({ row, month, budgets, write, close }) {
  const state = useSave(close)
  const available = row
    ? [row.category]
    : Object.keys(expenseCategories).filter(
        (c) => !budgets.some((b) => b.category === c),
      )
  function submit(e) {
    e.preventDefault()
    if (state.confirm || state.busy) return
    const form = new FormData(e.currentTarget)
    state.run(() => {
      const category = String(form.get('category'))
      return write('budgets', month + '_' + category, {
        month,
        category,
        amount: readAmount(form),
      })
    })
  }
  return (
    <Modal
      title={row ? 'Edit budget' : 'Add budget'}
      close={() => !state.busy && close()}
    >
      <p className="dialog-intro">
        Set a spending limit for {monthLabel(month)}.
      </p>
      <form onSubmit={submit}>
        <label>
          Category
          <select name="category" defaultValue={row?.category || available[0]}>
            {available.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <AmountInput amount={row?.amount} />
        <Actions
          state={state}
          edit={!!row}
          remove={() => write('budgets', row.id, null)}
          label="budget"
        />
      </form>
    </Modal>
  )
}

import { runTransaction } from 'firebase/firestore'

// Ledger documents contain scalar fields and, for Udhari, an ordered list of repayments.
function matchesOriginal(current, original) {
  const { id, ...fields } = original
  if (Object.keys(current).length !== Object.keys(fields).length) return false
  return Object.entries(fields).every(([key, value]) => {
    if (key !== 'repayments') return current[key] === value
    const latest = current.repayments
    return (
      Array.isArray(latest) &&
      latest.length === value.length &&
      latest.every(
        (item, i) =>
          item.amount === value[i].amount && item.date === value[i].date,
      )
    )
  })
}

export function saveEntry(ref, original, next) {
  return runTransaction(ref.firestore, async (tx) => {
    const snapshot = await tx.get(ref)
    if (original) {
      if (!snapshot.exists())
        throw new Error('This entry was deleted. Close this form to refresh.')
      if (!matchesOriginal(snapshot.data(), original))
        throw new Error(
          'This entry changed in another session. Close and reopen it to use the latest values.',
        )
    } else if (snapshot.exists()) {
      throw new Error(
        'This entry already exists. Close the form and open the existing entry.',
      )
    }
    if (next) tx.set(ref, next)
    else tx.delete(ref)
  })
}

export function recordRepayment(ref, original, amount, date) {
  return runTransaction(ref.firestore, async (tx) => {
    const snapshot = await tx.get(ref)
    if (!snapshot.exists())
      throw new Error('This entry was deleted. Close this form to refresh.')
    const latest = snapshot.data()
    if (
      ['name', 'date', 'direction', 'amount'].some(
        (key) => latest[key] !== original[key],
      )
    )
      throw new Error(
        'This entry changed. Reopen it before recording a repayment.',
      )
    if (amount > latest.remaining)
      throw new Error(
        latest.remaining === 0
          ? 'This entry is already settled.'
          : 'Repayment exceeds the remaining balance. Reopen the entry to see the latest balance.',
      )
    if (date < latest.date)
      throw new Error('Repayment cannot be dated before the entry.')
    tx.update(ref, {
      remaining: latest.remaining - amount,
      repayments: [...latest.repayments, { amount, date }],
    })
  })
}

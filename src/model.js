export const expenseCategories = {
  Groceries: { icon: 'basket', color: '#81ae92', tint: '#eaf2e9' },
  Dining: { icon: 'coffee', color: '#eda96f', tint: '#fcf0e3' },
  Shopping: { icon: 'bag', color: '#b3a1cd', tint: '#f0ecf5' },
  Housing: { icon: 'house', color: '#4d8677', tint: '#e5eeea' },
  Transport: { icon: 'car', color: '#90b7c8', tint: '#eaf1f5' },
  Entertainment: { icon: 'ticket', color: '#d69a9b', tint: '#f7eaea' },
  Utilities: { icon: 'bolt', color: '#bdad79', tint: '#f4f1e4' },
  Other: { icon: 'dots', color: '#a4aaa5', tint: '#eff0ec' },
}
export const incomeCategories = {
  Salary: { icon: 'briefcase', color: '#568b69', tint: '#e5f1e7' },
  Freelance: { icon: 'laptop', color: '#748fb0', tint: '#e9eef6' },
  Other: { icon: 'dots', color: '#829185', tint: '#edf1ed' },
}
export const categories = (type) =>
  type === 'income' ? incomeCategories : expenseCategories
const moneyFormatters = new Map()
export function money(paise, digits = 0) {
  if (!moneyFormatters.has(digits)) {
    moneyFormatters.set(digits, new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }))
  }
  return moneyFormatters.get(digits).format(paise / 100)
}
export const preciseMoney = (value) => money(value, value % 100 ? 2 : 0)
export const localDate = (date = new Date()) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
export const currentMonth = () => localDate().slice(0, 7)
export const monthDate = (month) =>
  new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 1, 12)
export function offsetMonth(month, offset) {
  const date = monthDate(month)
  date.setMonth(date.getMonth() + offset)
  return localDate(date).slice(0, 7)
}
export const monthLabel = (month, style = 'long') =>
  monthDate(month).toLocaleDateString('en-IN', {
    month: style,
    year: 'numeric',
  })
export const dateLabel = (date, includeYear = false) =>
  new Date(date + 'T12:00:00').toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: includeYear ? 'numeric' : undefined,
  })
export function totals(rows) {
  return rows.reduce(
    (result, row) => {
      result[row.type] += row.amount
      return result
    },
    { income: 0, expense: 0 },
  )
}

export function summarizeTransactions(transactions, month) {
  const rows = []
  const expenses = {}
  const months = new Map(Array.from({ length: 6 }, (_, index) => {
    const key = offsetMonth(month, index - 5)
    return [key, { key, income: 0, expense: 0 }]
  }))
  let balance = 0
  for (const row of transactions) {
    const key = row.date.slice(0, 7)
    const point = months.get(key)
    if (point) point[row.type] += row.amount
    if (key <= month) balance += row.type === 'income' ? row.amount : -row.amount
    if (key !== month) continue
    rows.push(row)
    if (row.type === 'expense')
      expenses[row.category] = (expenses[row.category] ?? 0) + row.amount
  }
  rows.sort((a, b) =>
    b.date.localeCompare(a.date) || b.createdAt - a.createdAt || b.id.localeCompare(a.id),
  )
  return { rows, expenses, balance, points: Array.from(months.values()) }
}

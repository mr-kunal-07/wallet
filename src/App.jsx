import { useEffect, useState } from 'react'
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import { Login } from './Login'
import { loginId } from './identity'
import { Button } from '@carbon/react'
import { Add, Dashboard } from '@carbon/icons-react'
import {
  ArrowDownUp,
  ArrowRight as Arrow,
  Check,
  ChevronRight,
  HandCoins,
  Pencil,
  PiggyBank,
  Search,
} from 'lucide-react'
import { useWallet } from './useWallet'
import { localFirebase } from './firebase'
import {
  currentMonth,
  expenseCategories,
  offsetMonth,
  preciseMoney,
  totals,
} from './model'
import { Balance, CashFlow, Spending } from './Charts'
import { BudgetForm, TransactionForm } from './Forms'
import { CategoryIcon, Empty, Modal, MonthPicker, TransactionRows } from './ui'
import { Udhari } from './Udhari'
import { Savings } from './Savings'

const views = {
  overview: 'Overview',
  transactions: 'Transactions',
  budgets: 'Budgets',
  savings: 'Savings',
  udhari: 'Udhari',
}
const navs = {
  overview: Dashboard,
  transactions: ArrowDownUp,
  savings: PiggyBank,
  udhari: HandCoins,
}
const routes = {
  overview: '/',
  transactions: '/transactions',
  budgets: '/budgets',
  savings: '/savings',
  udhari: '/udhari',
}

export default function App() {
  const wallet = useWallet()
  const location = useLocation()
  const from = location.state?.from
  const destination = Object.values(routes).includes(from) ? from : '/'
  const legacy = location.hash.slice(1)
  if (location.pathname === '/' && Object.hasOwn(routes, legacy))
    return <Navigate replace to={routes[legacy]} />
  if (wallet.user === undefined)
    return (
      <main className="session-loading" role="status">
        Opening Wallet…
      </main>
    )
  return (
    <Routes>
      {['login', 'register'].map((mode) => (
        <Route
          key={mode}
          path={'/' + mode}
          element={
            wallet.user ? (
              <Navigate replace to={destination} />
            ) : (
              <Login
                key={mode}
                register={mode === 'register'}
                returnTo={destination}
              />
            )
          }
        />
      ))}
      {Object.entries(routes).map(([id, path]) => (
        <Route
          key={id}
          path={path}
          element={
            wallet.user ? (
              <WalletScreen key={wallet.user.uid} page={id} wallet={wallet} />
            ) : (
              <Navigate replace to="/login" state={{ from: path }} />
            )
          }
        />
      ))}
      <Route path="*" element={<Navigate replace to="/" />} />
    </Routes>
  )
}
function BudgetCards({ budgets, rows, edit }) {
  return (
    <div className="budget-grid">
      {budgets.map((b) => {
        const spent = rows
          .filter((r) => r.type === 'expense' && r.category === b.category)
          .reduce((s, r) => s + r.amount, 0)
        const percent = Math.round((spent / b.amount) * 100)
        return (
          <button
            className="budget-card"
            key={b.id}
            onClick={() => edit(b)}
            aria-label={'Edit ' + b.category + ' budget'}
          >
            <div className="budget-title">
              <CategoryIcon type="expense" category={b.category} />
              <strong>{b.category}</strong>
              <Pencil size={14} />
            </div>
            <div className="budget-numbers">
              <strong>{preciseMoney(spent)}</strong>
              <small> of {preciseMoney(b.amount)}</small>
            </div>
            <div className="budget-track">
              <i
                style={{
                  width: Math.min(percent, 100) + '%',
                  background:
                    spent > b.amount
                      ? '#c7584c'
                      : expenseCategories[b.category].color,
                }}
              />
            </div>
            <div className="budget-caption">
              <span>
                {preciseMoney(Math.abs(b.amount - spent))}{' '}
                {spent > b.amount ? 'over budget' : 'left'}
              </span>
              <span>{percent}%</span>
            </div>
          </button>
        )
      })}
    </div>
  )
}
function MonthStats({ rows }) {
  const { income, expense } = totals(rows)
  return (
    <dl className="month-stats">
      <div>
        <dt>Income</dt>
        <dd>{preciseMoney(income)}</dd>
      </div>
      <div>
        <dt>Expenses</dt>
        <dd>{preciseMoney(expense)}</dd>
      </div>
      <div>
        <dt>Net cash flow</dt>
        <dd>{preciseMoney(income - expense)}</dd>
      </div>
    </dl>
  )
}

function Transactions({ rows, edit }) {
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('newest')
  const categories = [...new Set(rows.map((row) => row.category))].sort()
  const activeCategory = categories.includes(category) ? category : ''
  const filtered = !!(query.trim() || type !== 'all' || activeCategory)
  const shown = rows.filter(
    (r) =>
      (type === 'all' || r.type === type) &&
      (!activeCategory || r.category === activeCategory) &&
      (r.title + ' ' + r.category)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  if (sort === 'largest') shown.sort((a, b) => b.amount - a.amount)
  if (sort === 'oldest') shown.reverse()
  return (
    <div className="transaction-workspace">
      <MonthStats rows={rows} />
      <section className="panel detailed" aria-label="Transaction history">
        <div className="table-tools transaction-search">
          <div className="search-input">
            <Search size={16} />
            <input
              aria-label="Search transactions"
              value={query}
              placeholder="Search transactions"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
        <div className="table-tools transaction-options">
          <label>
            Type
            <select
              aria-label="Transaction type"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="all">All types</option>
              <option value="income">Income</option>
              <option value="expense">Expenses</option>
            </select>
          </label>
          <label>
            Category
            <select
              aria-label="Transaction category"
              value={activeCategory}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All</option>
              {categories.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Sort by
            <select
              aria-label="Sort transactions"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="largest">Amount</option>
            </select>
          </label>
        </div>
        <div className="transaction-results">
          <span role="status">
            {filtered ? `${shown.length} of ${rows.length}` : shown.length}{' '}
            {rows.length === 1 ? 'transaction' : 'transactions'}
          </span>
          {filtered && (
            <button
              className="text-link"
              onClick={() => {
                setQuery('')
                setType('all')
                setCategory('')
              }}
            >
              Clear filters
            </button>
          )}
        </div>
        {shown.length ? (
          <TransactionRows rows={shown} edit={edit} full />
        ) : (
          <Empty title="No transactions found">
            {rows.length
              ? 'Try changing your search or filters.'
              : 'Add your first transaction for this month.'}
          </Empty>
        )}
      </section>
    </div>
  )
}
function WalletScreen({ wallet, page }) {
  const [month, setMonth] = useState(currentMonth)
  const [dialog, setDialog] = useState(null)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    setDialog(null)
    window.scrollTo(0, 0)
  }, [page])
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(''), 3500)
    return () => clearTimeout(id)
  }, [notice])
  const { transactions, budgets } = wallet.data
  const rows = transactions
    .filter((r) => r.date.startsWith(month))
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        b.createdAt - a.createdAt ||
        b.id.localeCompare(a.id),
    )
  const budgetRows = budgets
    .filter((b) => b.month === month)
    .sort((a, b) => a.category.localeCompare(b.category))
  const cumulative = totals(
    transactions.filter((r) => r.date.slice(0, 7) <= month),
  )
  const flow = totals(rows)
  const previousMonth = offsetMonth(month, -1)
  const previousExpenses = totals(
    transactions.filter((row) => row.date.startsWith(previousMonth)),
  ).expense
  const transaction = (row) => setDialog({ kind: 'transaction', row })
  const budget = (row) => setDialog({ kind: 'budget', row })
  const close = () => setDialog(null)
  const name = loginId(wallet.user)
  const canAdd =
    page !== 'budgets' ||
    budgetRows.length < Object.keys(expenseCategories).length
  const account = () => setDialog({ kind: 'profile' })
  async function save(key, id, value) {
    await wallet.write(key, id, value)
    setNotice(
      (key === 'budgets' ? 'Budget' : 'Transaction') +
        (value ? ' saved' : ' deleted'),
    )
  }
  return (
    <div className="shell">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main-content').focus()
        }}
      >
        Skip to content
      </a>
      <header className="mobile-head">
        <Link to="/" className="brand" aria-label="Wallet overview">
          <span className="brand-mark" aria-hidden="true">
            W
          </span>
          Wallet<span className="brand-period">.</span>
        </Link>
        <button
          className="mobile-account"
          onClick={account}
          aria-label={'Your account, ' + name}
        >
          <span className="avatar">{name.slice(0, 1).toUpperCase()}</span>
        </button>
      </header>
      <aside className="sidebar">
        <Link to="/" className="brand desktop-brand">
          <span className="brand-mark" aria-hidden="true">
            W
          </span>
          Wallet<span className="brand-period">.</span>
        </Link>
        <nav aria-label="Main navigation">
          {Object.entries(views)
            .filter(([id]) => navs[id])
            .map(([id, label]) => {
              const Icon = navs[id]
              return (
                <NavLink to={routes[id]} end key={id}>
                  <Icon size={19} />
                  {label}
                </NavLink>
              )
            })}
        </nav>
        <div className="sidebar-bottom">
          <button className="account-switch" onClick={account}>
            <span className="avatar">{name.slice(0, 1).toUpperCase()}</span>
            <span>
              <strong>{name}</strong>
              <small>
                {localFirebase ? 'Local Firebase' : 'Personal account'}
              </small>
            </span>
            <ChevronRight size={15} />
          </button>
        </div>
      </aside>
      <main id="main-content" tabIndex={-1}>
        <header className="page-header">
          <div>
            <div className="heading-title">
              <h1>{views[page]}</h1>
            </div>
            <p>
              {page === 'overview'
                ? new Date().toLocaleDateString('en-IN', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })
                : page === 'budgets'
                  ? 'Monthly spending limits by category'
                  : page === 'udhari'
                    ? 'Money lent and borrowed'
                    : page === 'savings'
                      ? 'FDs, funds, investments and BCs'
                      : rows.length +
                        (rows.length === 1 ? ' transaction' : ' transactions')}
            </p>
          </div>
          {page !== 'udhari' && page !== 'savings' && (
            <div className="header-actions">
              <MonthPicker month={month} onChange={setMonth} />
              <Button
                size="md"
                renderIcon={Add}
                disabled={!canAdd || wallet.loading || !!wallet.failure}
                onClick={() =>
                  page === 'budgets' ? budget(null) : transaction(null)
                }
              >
                {page === 'budgets' ? 'Add budget' : 'Add transaction'}
              </Button>
            </div>
          )}
        </header>
        {wallet.failure ? (
          <div role="alert" className="failure">
            <p>{wallet.failure}</p>
            <button className="button secondary" onClick={wallet.retry}>
              Retry
            </button>
          </div>
        ) : wallet.loading ? (
          <div role="status" className="panel loading">
            Loading your wallet…
          </div>
        ) : page === 'overview' ? (
          <>
            <section
              className="panel dashboard-summary"
              aria-label="Monthly snapshot"
            >
              <div className="panel-top">
                <h2>Monthly snapshot</h2>
                <Link className="text-link" to="/transactions">
                  Transactions <Arrow size={15} />
                </Link>
              </div>
              <MonthStats rows={rows} />
              <div className="dashboard-actions">
                <p>
                  Previous month’s expenses:{' '}
                  <strong>{preciseMoney(previousExpenses)}</strong>
                </p>
                <Link className="text-link" to="/udhari">
                  Udhari <Arrow size={14} />
                </Link>
                <Link className="text-link" to="/savings">
                  Savings <Arrow size={14} />
                </Link>
              </div>
            </section>
            <div className="overview-grid">
              <Balance
                balance={cumulative.income - cumulative.expense}
                flow={flow}
              />
              <section className="panel recent">
                <div className="panel-top">
                  <h2>Recent transactions</h2>
                  <Link className="text-link" to="/transactions">
                    View all
                    <Arrow size={15} />
                  </Link>
                </div>
                {rows.length ? (
                  <TransactionRows rows={rows.slice(0, 6)} edit={transaction} />
                ) : (
                  <Empty title="No transactions yet">
                    Add a transaction to start tracking your money.
                  </Empty>
                )}
              </section>
              <CashFlow transactions={transactions} month={month} />
              <Spending rows={rows} />
            </div>
            {budgetRows.length > 0 && (
              <section className="overview-budgets">
                <div className="section-heading">
                  <h2>Budget progress</h2>
                  <Link className="text-link" to="/budgets">
                    View budgets
                    <Arrow size={15} />
                  </Link>
                </div>
                <BudgetCards
                  budgets={budgetRows.slice(0, 3)}
                  rows={rows}
                  edit={budget}
                />
              </section>
            )}
          </>
        ) : page === 'transactions' ? (
          <Transactions rows={rows} edit={transaction} />
        ) : page === 'udhari' ? (
          <Udhari uid={wallet.user.uid} />
        ) : page === 'savings' ? (
          <Savings uid={wallet.user.uid} />
        ) : budgetRows.length ? (
          <BudgetCards budgets={budgetRows} rows={rows} edit={budget} />
        ) : (
          <section className="panel">
            <Empty title="Plan your spending">
              Add a budget to set your first monthly category limit.
            </Empty>
          </section>
        )}
      </main>
      {dialog?.kind === 'transaction' && (
        <TransactionForm
          row={dialog.row}
          month={month}
          write={save}
          close={close}
        />
      )}
      {dialog?.kind === 'budget' && (
        <BudgetForm
          row={dialog.row}
          month={month}
          budgets={budgetRows}
          write={save}
          close={close}
        />
      )}
      {dialog?.kind === 'profile' && (
        <Modal title="Your account" close={close}>
          <p className="profile-email">{name}</p>
          <p className="dialog-intro">
            {localFirebase
              ? 'Your wallet is stored in Firebase on this PC.'
              : 'Your wallet uses the Wallet Firebase project.'}
          </p>
          <button
            className="button secondary"
            onClick={async () => {
              try {
                await wallet.logout()
                close()
                setNotice('Signed out')
              } catch {
                setNotice('Could not sign out. Try again.')
              }
            }}
          >
            Sign out
          </button>
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          <Check size={16} />
          {notice}
        </div>
      )}
    </div>
  )
}

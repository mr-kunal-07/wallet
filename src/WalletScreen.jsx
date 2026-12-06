import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { loginId } from './identity'
import { Button } from '@carbon/react'
import { Add } from '@carbon/icons-react'
import {
  ArrowDownUp,
  ArrowRight as Arrow,
  Check,
  ChevronRight,
  HandCoins,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  PiggyBank,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { useEntries, useProfile } from './useWallet'
import { saveEntry } from './entries'
import { localFirebase } from './firebase'
import { entryRef } from './database'
import { routes } from './routes'
import {
  currentMonth,
  expenseCategories,
  offsetMonth,
  preciseMoney,
  summarizeTransactions,
  totals,
} from './model'
import { Balance, CashFlow, Spending } from './Charts'
import { BudgetForm, TransactionForm } from './Forms'
import { CategoryIcon, Empty, Modal, MonthPicker, TransactionRows } from './ui'
import { LoadingState, PendingLabel } from './Loading'
import { Udhari } from './Udhari'
import { Savings } from './Savings'
import { InstallWallet } from './InstallWallet'
import { useServerSummary } from './summaries'

const views = {
  overview: 'Overview',
  transactions: 'Transactions',
  budgets: 'Budgets',
  savings: 'Savings',
  udhari: 'Udhari',
}
const navs = {
  overview: LayoutDashboard,
  transactions: ArrowDownUp,
  savings: PiggyBank,
  udhari: HandCoins,
}
const emptyRows = []
const ledgerPageSize = 50
const sidebarPreference = 'wallet.sidebar.collapsed'

function savedSidebarPreference() {
  try {
    return window.localStorage.getItem(sidebarPreference) === 'true'
  } catch {
    return false
  }
}

function subscribeToConnection(callback) {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

const isOnline = () => navigator.onLine

function WalletSidebar({ name, account, collapsed, toggle }) {
  const [hideHints, setHideHints] = useState(false)
  const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar'
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose

  useEffect(() => {
    if (!collapsed) return
    function dismissHint(event) {
      if (event.key === 'Escape') setHideHints(true)
    }
    window.addEventListener('keydown', dismissHint)
    return () => window.removeEventListener('keydown', dismissHint)
  }, [collapsed])

  return (
    <aside
      className="sidebar"
      id="wallet-sidebar"
      data-hide-hints={hideHints ? '' : undefined}
      onPointerOver={() => setHideHints(false)}
      onFocus={() => setHideHints(false)}
    >
      <div className="sidebar-header">
        <Link
          to="/"
          className="brand desktop-brand"
          aria-label="Wallet overview"
        >
          <span className="brand-mark" aria-hidden="true">
            W
          </span>
          <span className="sidebar-brand-label">
            Wallet<span className="brand-period">.</span>
          </span>
        </Link>
        <button
          type="button"
          className="sidebar-toggle sidebar-control"
          aria-label={label}
          aria-controls="wallet-sidebar"
          aria-expanded={!collapsed}
          onClick={() => {
            setHideHints(false)
            toggle()
          }}
        >
          <ToggleIcon size={18} aria-hidden="true" />
          <span className="sidebar-control-label" aria-hidden="true">
            {label}
          </span>
        </button>
      </div>
      <nav aria-label="Main navigation">
        <ul className="sidebar-links" role="list">
          {Object.entries(navs).map(([id, Icon]) => (
            <li key={id}>
              <NavLink
                className="sidebar-control"
                to={routes[id]}
                end
                aria-label={views[id]}
              >
                <Icon size={19} aria-hidden="true" />
                <span className="sidebar-control-label" aria-hidden="true">
                  {views[id]}
                </span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="sidebar-bottom">
        <button
          type="button"
          className="account-switch sidebar-control"
          aria-label={'Your account, ' + name}
          onClick={account}
        >
          <span className="avatar" aria-hidden="true">
            {name.slice(0, 1).toUpperCase()}
          </span>
          <span className="sidebar-account-label">
            <strong>{name}</strong>
            <small>
              {localFirebase ? 'Local Firebase' : 'Personal account'}
            </small>
          </span>
          <ChevronRight
            className="sidebar-account-arrow"
            size={15}
            aria-hidden="true"
          />
          <span
            className="sidebar-account-hint sidebar-control-label"
            aria-hidden="true"
          >
            Your account
          </span>
        </button>
      </div>
    </aside>
  )
}

function BudgetCards({ budgets, expenses, edit }) {
  return (
    <div className="budget-grid">
      {budgets.map((b) => {
        const spent = expenses[b.category] ?? 0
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
                      ? 'var(--negative)'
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
function MonthStats({ flow: { income, expense } }) {
  return (
    <dl className="month-stats">
      <div className="tone-positive">
        <dt>Income</dt>
        <dd>{preciseMoney(income)}</dd>
      </div>
      <div className="tone-negative">
        <dt>Expenses</dt>
        <dd>{preciseMoney(expense)}</dd>
      </div>
      <div
        className={
          income < expense
            ? 'tone-negative'
            : income > expense
              ? 'tone-positive'
              : undefined
        }
      >
        <dt>Net cash flow</dt>
        <dd>{preciseMoney(income - expense)}</dd>
      </div>
    </dl>
  )
}

function Transactions({ rows, flow, edit }) {
  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('newest')
  const categories = useMemo(
    () => [...new Set(rows.map((row) => row.category))].sort(),
    [rows],
  )
  const activeCategory = categories.includes(category) ? category : ''
  const search = query.trim().toLowerCase()
  const filtered = !!(search || type !== 'all' || activeCategory)
  const shown = useMemo(() => {
    if (!filtered && sort === 'newest') return rows
    const results = rows.filter(
      (row) =>
        (type === 'all' || row.type === type) &&
        (!activeCategory || row.category === activeCategory) &&
        (!search ||
          (row.title + ' ' + row.category).toLowerCase().includes(search)),
    )
    if (sort === 'largest') results.sort((a, b) => b.amount - a.amount)
    if (sort === 'oldest') results.reverse()
    return results
  }, [rows, filtered, type, activeCategory, search, sort])
  return (
    <div className="transaction-workspace">
      <MonthStats flow={flow} />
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
              <X size={15} aria-hidden="true" /> Clear filters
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
export default function WalletScreen({ user, logout, page }) {
  const online = useSyncExternalStore(subscribeToConnection, isOnline)
  const [month, setMonth] = useState(currentMonth)
  const [dialog, setDialog] = useState(null)
  const [logoutError, setLogoutError] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [notice, setNotice] = useState('')
  const [ledgerWindow, setLedgerWindow] = useState(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    savedSidebarPreference,
  )
  useEffect(() => {
    setDialog(null)
    document.title = views[page] + ' · Wallet'
    document.getElementById('main-content')?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [page])
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(''), 3500)
    return () => clearTimeout(id)
  }, [notice])
  const uid = user.uid
  const profile = useProfile(user)
  const monthly = page === 'transactions' || page === 'budgets'
  const ledgerPage = page === 'udhari' || page === 'savings'
  const ledgerSize =
    ledgerWindow?.page === page ? ledgerWindow.size : ledgerPageSize
  const overview = page === 'overview'
  const firstChartMonth = overview ? offsetMonth(month, -5) : null
  const primary = useEntries(uid, ledgerPage ? page : 'transactions', {
    min: monthly
      ? month + '-01'
      : firstChartMonth
        ? firstChartMonth + '-01'
        : undefined,
    max: ledgerPage ? undefined : month + '-31',
    size: ledgerPage ? ledgerSize + 1 : undefined,
  })
  const limits = useEntries(
    uid,
    page === 'overview' || page === 'budgets' ? 'budgets' : null,
    {
      field: 'month',
      min: month,
      max: month,
    },
  )
  const transactions = ledgerPage ? emptyRows : primary.rows
  const older = useServerSummary(uid, overview ? 'transactions' : null, {
    before: firstChartMonth ? firstChartMonth + '-01' : undefined,
    revision: primary.cached ? undefined : primary.rows,
  })
  const legacyHistory = useEntries(
    uid,
    overview && older.needsIndex ? 'transactions' : null,
    {
      max: overview ? offsetMonth(month, -6) + '-31' : undefined,
    },
  )
  const olderTotals = useMemo(
    () => totals(legacyHistory.rows),
    [legacyHistory.rows],
  )
  const prior = older.needsIndex
    ? !legacyHistory.loading &&
      !legacyHistory.awaitingServer &&
      !legacyHistory.failure
      ? olderTotals
      : null
    : older.totals
  const loadedSize = primary.size ? primary.size - 1 : ledgerSize
  const hasMore = ledgerPage && primary.rows.length > loadedSize
  const ledgerTotals = useServerSummary(uid, ledgerPage ? page : null, {
    on: hasMore,
    revision: primary.cached ? undefined : primary.rows,
  })
  const ledgerRows = useMemo(
    () => (ledgerPage ? primary.rows.slice(0, loadedSize) : emptyRows),
    [ledgerPage, primary.rows, loadedSize],
  )
  const paging = {
    more:
      hasMore || (ledgerPage && primary.paging && ledgerSize > ledgerPageSize),
    pending: primary.paging,
    disabled: !online,
    load: () => setLedgerWindow({ page, size: ledgerSize + ledgerPageSize }),
  }
  const budgets = limits.rows
  const loading = primary.loading || limits.loading
  const awaitingServer = primary.awaitingServer || limits.awaitingServer
  const failure = primary.failure || limits.failure
  const refreshFailure = primary.refreshFailure || limits.refreshFailure
  function retry() {
    if (primary.failure || primary.refreshFailure) primary.retry()
    if (limits.failure || limits.refreshFailure) limits.retry()
  }
  const { rows, expenses, balance, points } = useMemo(
    () => summarizeTransactions(transactions, month),
    [transactions, month],
  )
  const budgetRows = useMemo(
    () => [...budgets].sort((a, b) => a.category.localeCompare(b.category)),
    [budgets],
  )
  const flow = points[5]
  const previousExpenses = points[4].expense
  const transaction = (row) => setDialog({ kind: 'transaction', row })
  const budget = (row) => setDialog({ kind: 'budget', row })
  const close = () => setDialog(null)
  const name = loginId(user)
  const canAdd =
    page !== 'budgets' ||
    budgetRows.length < Object.keys(expenseCategories).length
  const account = () => {
    setLogoutError('')
    setDialog({ kind: 'profile' })
  }
  function toggleSidebar() {
    const next = !sidebarCollapsed
    setSidebarCollapsed(next)
    try {
      window.localStorage.setItem(sidebarPreference, String(next))
    } catch {
      // The control still works when storage is blocked.
    }
  }
  async function save(key, id, value, original) {
    await saveEntry(entryRef(uid, key, id), original, value)
    setNotice(
      (key === 'budgets' ? 'Budget' : 'Transaction') +
        (value ? ' saved' : ' deleted'),
    )
  }
  return (
    <div
      className="shell"
      data-sidebar={sidebarCollapsed ? 'collapsed' : undefined}
    >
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
      <WalletSidebar
        name={name}
        account={account}
        collapsed={sidebarCollapsed}
        toggle={toggleSidebar}
      />
      <main id="main-content" tabIndex={-1}>
        <header
          className={`page-header ${overview ? 'overview-header' : page === 'savings' ? 'savings-heading' : ''}`}
        >
          <div>
            <div className="heading-title">
              <h1>{views[page]}</h1>
              {overview && <InstallWallet dashboard />}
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
                      : failure || loading || awaitingServer
                        ? 'Monthly history'
                        : rows.length +
                          (rows.length === 1
                            ? ' transaction'
                            : ' transactions')}
            </p>
          </div>
          {page !== 'udhari' && page !== 'savings' && (
            <div className="header-actions">
              <MonthPicker month={month} onChange={setMonth} />
              <Button
                size="md"
                renderIcon={Add}
                disabled={!canAdd || loading || awaitingServer || !!failure}
                onClick={() =>
                  page === 'budgets' ? budget(null) : transaction(null)
                }
              >
                {page === 'budgets' ? 'Add budget' : 'Add transaction'}
              </Button>
            </div>
          )}
        </header>
        {profile.retrying && (
          <LoadingState layout="inline" label="Syncing account profile…" />
        )}
        {profile.failure && !profile.retrying && (
          <div role="alert" className="failure">
            <p>{profile.failure}</p>
            <button className="button secondary" onClick={profile.retry}>
              <RefreshCw size={15} aria-hidden="true" /> Retry profile
            </button>
          </div>
        )}
        {!failure && refreshFailure && (
          <div className="sync-status" role="status">
            Showing last synced data. Wallet couldn’t refresh.
            <button className="button secondary" onClick={retry}>
              <RefreshCw size={15} aria-hidden="true" /> Retry
            </button>
          </div>
        )}
        {!failure &&
          !loading &&
          !awaitingServer &&
          !refreshFailure &&
          !online && (
            <p className="sync-status" role="status">
              Offline. Showing last synced data.
            </p>
          )}
        {failure ? (
          <div role="alert" className="failure">
            <p>{failure}</p>
            <button className="button secondary" onClick={retry}>
              <RefreshCw size={15} aria-hidden="true" /> Retry
            </button>
          </div>
        ) : (loading || awaitingServer) && !online ? (
          <p className="sync-status" role="status">
            Connect to the internet to load {views[page].toLowerCase()}.
          </p>
        ) : loading || awaitingServer ? (
          <LoadingState
            layout={page}
            label={
              awaitingServer
                ? 'Waiting for Firebase to confirm your records. Check your connection.'
                : 'Loading ' + views[page].toLowerCase() + '…'
            }
          />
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
              <MonthStats flow={flow} />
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
                balance={prior ? balance + prior.income - prior.expense : null}
                delayed={
                  !!(
                    (older.error && !older.needsIndex) ||
                    legacyHistory.failure ||
                    legacyHistory.refreshFailure ||
                    (!online && !prior)
                  )
                }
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
              <CashFlow points={points} />
              <Spending expenses={expenses} />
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
                  expenses={expenses}
                  edit={budget}
                />
              </section>
            )}
          </>
        ) : page === 'transactions' ? (
          <Transactions rows={rows} flow={flow} edit={transaction} />
        ) : page === 'udhari' ? (
          <Udhari
            uid={uid}
            rows={ledgerRows}
            notify={setNotice}
            paging={paging}
            fullTotals={hasMore ? ledgerTotals : null}
          />
        ) : page === 'savings' ? (
          <Savings
            uid={uid}
            rows={ledgerRows}
            notify={setNotice}
            paging={paging}
            fullTotals={hasMore ? ledgerTotals : null}
          />
        ) : budgetRows.length ? (
          <BudgetCards budgets={budgetRows} expenses={expenses} edit={budget} />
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
        <Modal title="Your account" busy={signingOut} close={close}>
          {logoutError && (
            <p className="form-error" role="alert">
              {logoutError}
            </p>
          )}
          <p className="profile-email">{name}</p>
          <p className="dialog-intro">
            {localFirebase
              ? 'Your wallet is stored in Firebase on this PC.'
              : 'Your wallet uses the Wallet Firebase project.'}
          </p>
          <InstallWallet />
          <button
            className="button secondary"
            disabled={signingOut}
            onClick={async () => {
              setSigningOut(true)
              try {
                await logout()
                close()
                setNotice('Signed out')
              } catch {
                setSigningOut(false)
                setLogoutError('Could not sign out. Try again.')
              }
            }}
          >
            {signingOut ? (
              <PendingLabel>Signing out…</PendingLabel>
            ) : (
              <>
                <LogOut size={16} aria-hidden="true" /> Sign out
              </>
            )}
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

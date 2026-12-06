export function PendingLabel({ children }) {
  return (
    <span className="pending-label">
      <span className="wallet-spinner" aria-hidden="true" />
      {children}
    </span>
  )
}

const Shape = ({ kind }) => (
  <span className={`skeleton-block skeleton-${kind}`} aria-hidden="true" />
)

function SkeletonMetric() {
  return (
    <div className="skeleton-metric">
      <Shape kind="caption" />
      <Shape kind="value" />
    </div>
  )
}

function SkeletonMetrics() {
  return (
    <div className="panel skeleton-metrics">
      <SkeletonMetric />
      <SkeletonMetric />
      <SkeletonMetric />
    </div>
  )
}

function SkeletonRows({ count = 4, className = '', heading = false }) {
  return (
    <div className={`panel skeleton-list ${className}`}>
      {heading && (
        <div className="skeleton-list-heading">
          <Shape kind="heading" />
        </div>
      )}
      {Array.from({ length: count }, (_, index) => (
        <div className="skeleton-row" key={index}>
          <Shape kind="icon" />
          <div className="skeleton-row-copy">
            <Shape kind="name" />
            <Shape kind="meta" />
          </div>
          <Shape kind="amount" />
        </div>
      ))}
    </div>
  )
}

function OverviewSkeleton() {
  return (
    <>
      <SkeletonMetrics />
      <div className="overview-grid">
        <div className="panel balance-card skeleton-card skeleton-balance">
          <Shape kind="heading" />
          <Shape kind="large-amount" />
          <Shape kind="caption" />
        </div>
        <SkeletonRows count={3} heading className="recent" />
        <div className="panel cash-card skeleton-card">
          <Shape kind="heading" />
          <div className="skeleton-chart">
            {Array.from({ length: 6 }, (_, index) => (
              <Shape kind="bar" key={index} />
            ))}
          </div>
        </div>
        <div className="panel spending skeleton-card">
          <Shape kind="heading" />
          <Shape kind="donut" />
        </div>
      </div>
    </>
  )
}

function PageSkeleton({ layout }) {
  if (layout === 'overview') return <OverviewSkeleton />
  if (layout === 'transactions') {
    return (
      <>
        <SkeletonMetrics />
        <SkeletonRows heading />
      </>
    )
  }
  if (layout === 'budgets') {
    return (
      <div className="budget-grid skeleton-budget-grid">
        {[0, 1, 2].map((index) => (
          <div className="panel skeleton-card" key={index}>
            <Shape kind="heading" />
            <Shape kind="value" />
            <Shape kind="track" />
          </div>
        ))}
      </div>
    )
  }
  return (
    <>
      <div className={`panel skeleton-toolbar skeleton-toolbar--${layout}`}>
        <SkeletonMetric />
        {layout === 'udhari' && <SkeletonMetric />}
        <Shape kind="control" />
      </div>
      <SkeletonRows />
    </>
  )
}

export function LoadingState({
  label = 'Opening Wallet…',
  layout = 'session',
}) {
  const session = layout === 'session'
  const inline = layout === 'inline'
  return (
    <div
      className={`wallet-loading loading-${session || inline ? layout : 'ledger'}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <span className="sr-status">{label}</span>
      {session ? (
        <div className="skeleton-session" aria-hidden="true">
          <Shape kind="heading" />
          <Shape kind="field" />
          <Shape kind="field" />
          <Shape kind="button" />
        </div>
      ) : inline ? (
        <div className="skeleton-inline" aria-hidden="true">
          <Shape kind="heading" />
        </div>
      ) : (
        <div className="skeleton-page" aria-hidden="true">
          <PageSkeleton layout={layout} />
        </div>
      )}
    </div>
  )
}

export function LoadingAmount({ label, balance = false }) {
  return (
    <span
      className={
        balance ? 'loading-amount loading-amount--balance' : 'loading-amount'
      }
      role="status"
    >
      <span className="sr-status">{label}</span>
      <Shape kind="amount" />
    </span>
  )
}

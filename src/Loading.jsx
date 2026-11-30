export function PendingLabel({ children }) {
  return (
    <span className="pending-label">
      <span className="wallet-spinner" aria-hidden="true" />
      {children}
    </span>
  )
}

export function LoadingState({
  label = 'Opening Wallet…',
  layout = 'session',
}) {
  return (
    <div
      className={'wallet-loading loading-' + layout}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <PendingLabel>{label}</PendingLabel>
      {layout === 'ledger' && (
        <div className="loading-preview" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
      )}
    </div>
  )
}

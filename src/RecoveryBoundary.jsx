import { Component } from 'react'

export class RecoveryBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="wallet-loading loading-session">
          <h1>Wallet couldn’t open this screen</h1>
          <p role="alert">
            Check your connection and reload Wallet to try again.
          </p>
          <button
            className="button primary"
            onClick={() => window.location.reload()}
          >
            Reload Wallet
          </button>
        </main>
      )
    }
    return this.props.children
  }
}

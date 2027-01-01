import React from 'react'

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, errorInfo) {
    console.error('HarvestIQ application error:', error, errorInfo)
  }

  handleRetry = () => {
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <main style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: '#f5f8f4',
          fontFamily: 'Arial, sans-serif',
          textAlign: 'center'
        }}>
          <section style={{
            maxWidth: '440px',
            padding: '36px',
            background: '#ffffff',
            borderRadius: '16px',
            boxShadow: '0 8px 30px rgba(0,0,0,0.08)'
          }}>
            <h2 style={{ color: '#245c35' }}>
              Something went wrong
            </h2>
            <p style={{ color: '#555', lineHeight: 1.6 }}>
              HarvestIQ encountered an unexpected error.
              Please reload the application to try again.
            </p>
            <button
              type="button"
              onClick={this.handleRetry}
              style={{
                padding: '12px 24px',
                border: 0,
                borderRadius: '8px',
                background: '#245c35',
                color: '#ffffff',
                cursor: 'pointer',
                fontWeight: 600
              }}
            >
              Reload Application
            </button>
          </section>
        </main>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary

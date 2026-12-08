import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import OrderPage from './OrderPage.jsx'
import AdminOrders from './AdminOrders.jsx'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    this.setState({ error, errorInfo });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '2rem', color: 'white' }}>
          <h1>Something went wrong.</h1>
          <details style={{ whiteSpace: 'pre-wrap' }}>
            {this.state.error && this.state.error.toString()}
            <br />
            {this.state.errorInfo && this.state.errorInfo.componentStack}
          </details>
        </div>
      );
    }
    return this.props.children;
  }
}

export function renderPage(element, theme) {
  if (theme) document.body.classList.add(theme);
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <ErrorBoundary>{element}</ErrorBoundary>
    </StrictMode>,
  );
}

// One year's order page; ?page=admin shows that year's admin view.
export function renderYear(config) {
  const isAdmin = new URLSearchParams(window.location.search).get('page') === 'admin';
  renderPage(isAdmin ? <AdminOrders config={config} /> : <OrderPage config={config} />, config.theme);
}

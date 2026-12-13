import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './auth.jsx';
import { MarketplaceProvider } from './marketplace.jsx';
import { CartProvider } from './cart.jsx';
import { LocationProvider } from './location.jsx';
import App from './App.jsx';
import './styles.css';
import { PORTAL, PORTAL_META } from './portal.js';

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="main" style={{ paddingTop: 48 }}>
          <div className="card pad stack" style={{ maxWidth: 520, margin: '0 auto' }}>
            <h2>Something went wrong loading this page</h2>
            <span className="muted small">{this.state.error?.message || 'Unexpected error'}</span>
            <button type="button" className="btn primary" style={{ alignSelf: 'flex-start' }} onClick={() => window.location.reload()}>Reload page</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// The tab title, the installed-app name and icon follow the address: Armerd, Armerd Club, Armerd Admin, Armerd Delivery.
{
  const m = PORTAL_META[PORTAL];
  document.title = m.title;
  document.documentElement.dataset.portal = PORTAL;
  const set = (tag, attrs) => { const el = document.createElement(tag); Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v)); document.head.appendChild(el); };
  set('link', { rel: 'manifest', href: m.manifest });
  set('link', { rel: 'apple-touch-icon', href: m.icon });
  set('meta', { name: 'theme-color', content: m.color });
  set('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
  set('meta', { name: 'apple-mobile-web-app-title', content: m.title });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <MarketplaceProvider>
            <CartProvider>
              <LocationProvider>
                <App />
              </LocationProvider>
            </CartProvider>
          </MarketplaceProvider>
        </AuthProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  </StrictMode>
);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './auth.jsx';
import { MarketplaceProvider } from './marketplace.jsx';
import { CartProvider } from './cart.jsx';
import { LocationProvider } from './location.jsx';
import App from './App.jsx';
import './styles.css';
import { PORTAL, PORTAL_META } from './portal.js';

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
  </StrictMode>
);

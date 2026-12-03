import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';
import { useAuth } from './auth.jsx';

// Is the player-facing marketplace open yet? While Armerd onboards clubs it's closed: clubs use the back office, POS,
// inventory, members and stringing, and players see a "coming soon" page with a waiting list. Armerd admins always
// see the real shop so they can test it before opening.
const Ctx = createContext({ loading: true, open: true });

export function MarketplaceProvider({ children }) {
  const [cfg, setCfg] = useState({ loading: true, open: true });
  useEffect(() => {
    api('/store/config').then((c) => setCfg({ loading: false, open: !!c.marketplaceOpen })).catch(() => setCfg({ loading: false, open: true }));
  }, []);
  const { user } = useAuth();
  return <Ctx.Provider value={{ ...cfg, open: cfg.open || !!user?.isAdmin }}>{children}</Ctx.Provider>;
}

export const useMarketplace = () => useContext(Ctx);

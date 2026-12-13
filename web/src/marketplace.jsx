import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api.js';
import { useAuth } from './auth.jsx';

// Is the player-facing marketplace open yet? While Armerd onboards clubs it's closed: clubs use the back office, POS,
// inventory, members and stringing, and players see a "coming soon" page with a waiting list. Armerd admins always
// see the real shop so they can test it before opening.
const DEFAULT_MODULES = { orders: false, members: false, onlineStore: false, locations: false };
const Ctx = createContext({ loading: true, open: true, demoMode: false, modules: DEFAULT_MODULES, reloadConfig: () => {} });

export function MarketplaceProvider({ children }) {
  const [cfg, setCfg] = useState({ loading: true, open: true, demoMode: false, modules: DEFAULT_MODULES });
  const reloadConfig = useCallback(() => {
    api('/store/config')
      .then((c) => setCfg({ loading: false, open: !!c.marketplaceOpen, demoMode: !!c.demoMode, modules: { ...DEFAULT_MODULES, ...(c.clubModules || {}) } }))
      .catch(() => setCfg({ loading: false, open: true, demoMode: false, modules: DEFAULT_MODULES }));
  }, []);
  useEffect(() => { reloadConfig(); }, [reloadConfig]);
  const { user } = useAuth();
  return <Ctx.Provider value={{ ...cfg, open: cfg.open || !!user?.isAdmin, reloadConfig }}>{children}</Ctx.Provider>;
}

export const useMarketplace = () => useContext(Ctx);

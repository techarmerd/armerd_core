import { createContext, useContext, useEffect, useState } from 'react';

// One cart for the whole player account. Lines can come from any club — which club fulfils
// each line only matters at checkout (pickup needs one specific club; delivery can be sourced
// from wherever has stock), never while browsing.
const CartCtx = createContext(null);
const KEY = 'armerd_cart';

export function CartProvider({ children }) {
  const [cart, setCart] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(saved?.lines) ? saved : { lines: [] };
    } catch { return { lines: [] }; }
  });
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(cart)); }, [cart]);
  useEffect(() => {
    const clearOnLogout = () => setCart({ lines: [] });
    window.addEventListener('armerd:logout', clearOnLogout);
    return () => window.removeEventListener('armerd:logout', clearOnLogout);
  }, []);

  const add = (clubSlug, clubName, line) => setCart((c) => {
    const key = clubSlug + '|' + line.variantId + '|' + JSON.stringify(line.stringing || null);
    const found = c.lines.find((l) => l.key === key);
    const { maxStock, ...cleanLine } = line;
    const cap = maxStock != null ? Math.min(20, maxStock) : 20;
    const lines = found
      ? c.lines.map((l) => (l.key === key ? { ...l, qty: Math.min(cap, l.qty + line.qty) } : l))
      : [...c.lines, { ...cleanLine, qty: Math.min(cap, cleanLine.qty), clubSlug, clubName, key }];
    return { lines };
  });
  const setQty = (key, qty) => setCart((c) => ({ lines: c.lines.map((l) => (l.key === key ? { ...l, qty } : l)).filter((l) => l.qty > 0) }));
  const removeClub = (clubSlug) => setCart((c) => ({ lines: c.lines.filter((l) => l.clubSlug !== clubSlug) }));
  const clear = () => setCart({ lines: [] });
  const count = cart.lines.reduce((s, l) => s + l.qty, 0);

  // Lines grouped by club, in the order each club first appeared — how the cart and checkout render.
  const groups = [];
  for (const l of cart.lines) {
    let g = groups.find((g) => g.clubSlug === l.clubSlug);
    if (!g) { g = { clubSlug: l.clubSlug, clubName: l.clubName, lines: [] }; groups.push(g); }
    g.lines.push(l);
  }

  return <CartCtx.Provider value={{ cart, groups, add, setQty, removeClub, clear, count }}>{children}</CartCtx.Provider>;
}

export const useCart = () => useContext(CartCtx);

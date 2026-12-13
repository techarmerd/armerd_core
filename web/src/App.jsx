import { Routes, Route, Navigate, useSearchParams, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { PORTAL, ownerOf, isAllowed, originFor } from './portal.js';
import { useMarketplace } from './marketplace.jsx';
import { useAuth, homeFor } from './auth.jsx';
import { ClubLayout, AdminLayout, StoreLayout, RequireAuth, OwnerOnly, ModuleGate } from './components/Layouts.jsx';
import { Loading } from './components/ui.jsx';

import Landing from './pages/marketing/Landing.jsx';
import ClubsLanding from './pages/marketing/ClubsLanding.jsx';
import ComingSoon from './pages/marketing/ComingSoon.jsx';
import AdminLaunch from './pages/admin/Launch.jsx';
import AdminSecurity from './pages/admin/Security.jsx';
import VendorPortal from './pages/vendor/VendorPortal.jsx';
import Login, { ResetPassword } from './pages/auth/Login.jsx';
import Register from './pages/auth/Register.jsx';
import StartClub from './pages/auth/StartClub.jsx';

import Setup from './pages/club/Setup.jsx';
import Dashboard from './pages/club/Dashboard.jsx';
import Orders from './pages/club/Orders.jsx';
import POS from './pages/club/POS.jsx';
import Stringing from './pages/club/Stringing.jsx';
import Inventory from './pages/club/Inventory.jsx';
import Purchasing from './pages/club/Purchasing.jsx';
import ProductForm from './pages/club/ProductForm.jsx';
import Import from './pages/club/Import.jsx';
import Catalog from './pages/club/Catalog.jsx';
import Reports from './pages/club/Reports.jsx';
import ClubPayouts from './pages/club/Payouts.jsx';
import Promotions from './pages/club/Promotions.jsx';
import StoreSettings from './pages/club/StoreSettings.jsx';
import CashUp from './pages/club/CashUp.jsx';
import Receipt from './pages/club/Receipt.jsx';
import Returns from './pages/club/Returns.jsx';
import Members from './pages/club/Members.jsx';
import Team from './pages/club/Team.jsx';

import FindClub, { ClubFinder } from './pages/store/FindClub.jsx';
import PlayerDashboard from './pages/store/Dashboard.jsx';
import StoreHome from './pages/store/StoreHome.jsx';
import ProductPage from './pages/store/ProductPage.jsx';
import Cart from './pages/store/Cart.jsx';
import MyOrders from './pages/store/MyOrders.jsx';
import OrderPage from './pages/store/OrderPage.jsx';
import Account from './pages/store/Account.jsx';
import Notifications from './pages/store/Notifications.jsx';

import AdminOverview from './pages/admin/Overview.jsx';
import AdminClubs from './pages/admin/Clubs.jsx';
import AdminClubDetail from './pages/admin/ClubDetail.jsx';
import AdminOrders from './pages/admin/Orders.jsx';
import AdminUsers from './pages/admin/Users.jsx';
import AdminAudit from './pages/admin/Audit.jsx';
import AdminUserDetail from './pages/admin/UserDetail.jsx';
import AdminCatalogue from './pages/admin/Catalogue.jsx';
import AdminMarkets from './pages/admin/Markets.jsx';
import AdminFinance from './pages/admin/Finance.jsx';
import AdminAnalytics from './pages/admin/Analytics.jsx';
import AdminSettings from './pages/admin/Settings.jsx';
import AdminDelivery from './pages/admin/Delivery.jsx';
import AdminReturns from './pages/admin/Returns.jsx';
import AdminAnnouncements from './pages/admin/Announcements.jsx';
import AdminSearch from './pages/admin/Search.jsx';
import RiderApply from './pages/rider/RiderApply.jsx';
import { RiderLayout, RiderJobs, RiderTrip, RiderEarnings, RiderProfile } from './pages/rider/RiderApp.jsx';

// What "/" shows depends on which address you're on (see portal.js).
function Home() {
  const auth = useAuth();
  const market = useMarketplace();
  if (auth.loading) return <Loading />;
  if (PORTAL === 'admin') return <Navigate to={auth.user?.isAdmin ? '/admin' : '/login/admin'} replace />;
  if (PORTAL === 'rider') return <Navigate to={auth.rider ? '/rider' : '/login/rider'} replace />;
  if (auth.user) return <Navigate to={homeFor(auth)} replace />;
  if (PORTAL === 'club') return <ClubsLanding />;
  return market.loading ? <Loading /> : market.open ? <Landing /> : <ClubsLanding />;
}

// Asking one address for another portal's page sends the browser to the right address, keeping the path.
function PortalGuard({ children }) {
  const loc = useLocation();
  const owner = ownerOf(loc.pathname, loc.search);
  const ok = isAllowed(PORTAL, owner, loc.pathname);
  useEffect(() => {
    if (!ok) window.location.replace(originFor(owner, window.location) + loc.pathname + loc.search + loc.hash);
  }, [ok, owner, loc.pathname, loc.search, loc.hash]);
  return ok ? children : <Loading what="Taking you to the right place" />;
}

// Player pages show a "coming soon" page until Armerd opens the marketplace.
function MarketplaceGate({ children }) {
  const m = useMarketplace();
  if (m.loading) return <Loading />;
  return m.open ? children : <ComingSoon />;
}
// Player sign-up waits for the marketplace; club sign-up (?club=1) is always open.
function RegisterGate() {
  const [params] = useSearchParams();
  const m = useMarketplace();
  if (m.loading) return <Loading />;
  return params.get('club') === '1' || m.open ? <Register /> : <ComingSoon />;
}

export default function App() {
  return (
    <PortalGuard>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login portal="player" />} />
      <Route path="/login/club" element={<Login portal="club" />} />
      <Route path="/login/admin" element={<Login portal="admin" />} />
      <Route path="/login/rider" element={<Login portal="rider" />} />
      <Route path="/forgot-password" element={<ResetPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/rider/apply" element={<RiderApply />} />
      <Route path="/rider" element={<RequireAuth><RiderLayout /></RequireAuth>}>
        <Route index element={<RiderJobs />} />
        <Route path="active" element={<RiderTrip />} />
        <Route path="earnings" element={<RiderEarnings />} />
        <Route path="profile" element={<RiderProfile />} />
      </Route>
      <Route path="/register" element={<RegisterGate />} />
      <Route path="/start" element={<RequireAuth><StartClub /></RequireAuth>} />
      <Route path="/vendor/:token" element={<VendorPortal />} />

      <Route path="/club/:clubId/pos" element={<RequireAuth><POS /></RequireAuth>} />
      <Route path="/club/:clubId/receipt/:orderId" element={<RequireAuth><Receipt /></RequireAuth>} />
      <Route path="/club/:clubId" element={<RequireAuth><ClubLayout /></RequireAuth>}>
        <Route index element={<Dashboard />} />
        <Route path="setup" element={<OwnerOnly><Setup /></OwnerOnly>} />
        <Route path="orders" element={<ModuleGate name="orders" label="Orders & fulfilment"><Orders /></ModuleGate>} />
        <Route path="stringing" element={<Stringing />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="inventory/new" element={<ProductForm />} />
        <Route path="inventory/import" element={<OwnerOnly><Import /></OwnerOnly>} />
        <Route path="inventory/catalog" element={<Catalog />} />
        <Route path="inventory/:productId" element={<ProductForm />} />
        <Route path="purchasing" element={<OwnerOnly><Purchasing /></OwnerOnly>} />
        <Route path="reports" element={<Reports />} />
        <Route path="promotions" element={<Promotions />} />
        <Route path="cash-up" element={<CashUp />} />
        <Route path="store" element={<OwnerOnly><ModuleGate name="onlineStore" label="Online store"><StoreSettings /></ModuleGate></OwnerOnly>} />
        <Route path="payouts" element={<OwnerOnly><ClubPayouts /></OwnerOnly>} />
        <Route path="returns" element={<Returns />} />
        <Route path="members" element={<ModuleGate name="members" label="Members & billing"><Members /></ModuleGate>} />
        <Route path="team" element={<OwnerOnly><Team /></OwnerOnly>} />
      </Route>

      <Route element={<MarketplaceGate><StoreLayout /></MarketplaceGate>}>
        <Route path="/store" element={<FindClub />} />
        <Route path="/clubs" element={<ClubFinder />} />
        <Route path="/me" element={<RequireAuth><PlayerDashboard /></RequireAuth>} />
        <Route path="/store/:slug" element={<StoreHome />} />
        <Route path="/store/:slug/p/:productId" element={<ProductPage />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/me/orders" element={<RequireAuth><MyOrders /></RequireAuth>} />
        <Route path="/me/orders/:id" element={<RequireAuth><OrderPage /></RequireAuth>} />
        <Route path="/me/account" element={<RequireAuth><Account /></RequireAuth>} />
        <Route path="/me/notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
      </Route>

      <Route path="/admin" element={<RequireAuth admin><AdminLayout /></RequireAuth>}>
        <Route index element={<AdminOverview />} />
        <Route path="clubs" element={<AdminClubs />} />
        <Route path="clubs/:id" element={<AdminClubDetail />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="users/:id" element={<AdminUserDetail />} />
        <Route path="catalogue" element={<AdminCatalogue />} />
        <Route path="markets" element={<AdminMarkets />} />
        <Route path="finance" element={<AdminFinance />} />
        <Route path="analytics" element={<AdminAnalytics />} />
        <Route path="security" element={<AdminSecurity />} />
        <Route path="launch" element={<AdminLaunch />} />
        <Route path="delivery" element={<AdminDelivery />} />
        <Route path="returns" element={<AdminReturns />} />
        <Route path="announcements" element={<AdminAnnouncements />} />
        <Route path="search" element={<AdminSearch />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="audit" element={<AdminAudit />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </PortalGuard>
  );
}

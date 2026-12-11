import { Routes, Route } from 'react-router-dom';

import Layout from './components/layout/Layout.jsx';

// Public
import Home from './pages/Home.jsx';
import HowItWorks from './pages/HowItWorks.jsx';
import Prices from './pages/Prices.jsx';
import Shop from './pages/Shop.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import Calculator from './pages/Calculator.jsx';
import Sell from './pages/Sell.jsx';
import Delivery from './pages/Delivery.jsx';
import Security from './pages/Security.jsx';
import Help from './pages/Help.jsx';
import Contact from './pages/Contact.jsx';
import Returns from './pages/Returns.jsx';
import Legal from './pages/Legal.jsx';
import NotFound from './pages/NotFound.jsx';

// Auth
import Register from './pages/Register.jsx';
import Login from './pages/Login.jsx';

// Cart / Checkout
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import CheckoutSuccess from './pages/CheckoutSuccess.jsx';
import OrderStatus from './pages/OrderStatus.jsx';

// Account
import AccountLayout from './pages/account/AccountLayout.jsx';
import Dashboard from './pages/account/Dashboard.jsx';
import Metals from './pages/account/Metals.jsx';
import Vault from './pages/account/Vault.jsx';
import Transactions from './pages/account/Transactions.jsx';
import Orders from './pages/account/Orders.jsx';
import OrderDetail from './pages/account/OrderDetail.jsx';
import OrderTracking from './pages/account/OrderTracking.jsx';
import Addresses from './pages/account/Addresses.jsx';
import Settings from './pages/account/Settings.jsx';
import Verification from './pages/account/Verification.jsx';
import VerificationStep from './pages/account/VerificationStep.jsx';
import Password from './pages/account/Password.jsx';
import Notifications from './pages/account/Notifications.jsx';
import Documents from './pages/account/Documents.jsx';
import TaxStatements from './pages/account/TaxStatements.jsx';
import Funds from './pages/account/Funds.jsx';
import Trade from './pages/account/Trade.jsx';
import Explore from './pages/account/Explore.jsx';
import CustomerCare from './pages/account/CustomerCare.jsx';

// Admin
import AdminLogin from './pages/admin/AdminLogin.jsx';
import AdminLayout from './pages/admin/AdminLayout.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import AdminOrders from './pages/admin/AdminOrders.jsx';
import AdminInventory from './pages/admin/AdminInventory.jsx';
import AdminProducts from './pages/admin/AdminProducts.jsx';
import AdminPricing from './pages/admin/AdminPricing.jsx';
import AdminCustomers from './pages/admin/AdminCustomers.jsx';
import AdminVerification from './pages/admin/AdminVerification.jsx';
import AdminPayments from './pages/admin/AdminPayments.jsx';
import AdminTax from './pages/admin/AdminTax.jsx';
import AdminPromotions from './pages/admin/AdminPromotions.jsx';
import AdminSupport from './pages/admin/AdminSupport.jsx';
import AdminReports from './pages/admin/AdminReports.jsx';
import AdminStaff from './pages/admin/AdminStaff.jsx';
import AdminAuditLogs from './pages/admin/AdminAuditLogs.jsx';
import AdminSettings from './pages/admin/AdminSettings.jsx';

export default function App() {
  return (
    <Routes>
      {/* Admin console (separate shell) */}
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="inventory" element={<AdminInventory />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="pricing" element={<AdminPricing />} />
        <Route path="customers" element={<AdminCustomers />} />
        <Route path="verification" element={<AdminVerification />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="tax" element={<AdminTax />} />
        <Route path="promotions" element={<AdminPromotions />} />
        <Route path="support" element={<AdminSupport />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="staff" element={<AdminStaff />} />
        <Route path="audit-logs" element={<AdminAuditLogs />} />
        <Route path="settings" element={<AdminSettings />} />
      </Route>

      {/* Storefront + account (shared shell) */}
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/prices" element={<Prices />} />
        <Route path="/shop" element={<Shop />} />
        <Route path="/shop/gold" element={<Shop metal="gold" />} />
        <Route path="/shop/silver" element={<Shop metal="silver" />} />
        <Route path="/products/:slug" element={<ProductDetail />} />
        <Route path="/calculator" element={<Calculator />} />
        <Route path="/sell" element={<Sell />} />
        <Route path="/delivery" element={<Delivery />} />
        <Route path="/security" element={<Security />} />
        <Route path="/help" element={<Help />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/returns" element={<Returns />} />
        <Route path="/legal/:doc" element={<Legal />} />

        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />

        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/checkout/payment" element={<Checkout initialStage={3} />} />
        <Route path="/checkout/success" element={<CheckoutSuccess />} />
        <Route path="/order-status/:id" element={<OrderStatus />} />

        <Route path="/account" element={<AccountLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="metals" element={<Metals />} />
          <Route path="vault" element={<Vault />} />
          <Route path="transactions" element={<Transactions />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:id" element={<OrderDetail />} />
          <Route path="orders/:id/tracking" element={<OrderTracking />} />
          <Route path="addresses" element={<Addresses />} />
          <Route path="settings" element={<Settings />} />
          <Route path="settings/password" element={<Password />} />
          <Route path="verification" element={<Verification />} />
          <Route path="verification/:step" element={<VerificationStep />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="documents" element={<Documents />} />
          <Route path="tax" element={<TaxStatements />} />
          <Route path="funds" element={<Funds />} />
          <Route path="trade" element={<Trade />} />
          <Route path="explore" element={<Explore />} />
          <Route path="customer-care" element={<CustomerCare />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

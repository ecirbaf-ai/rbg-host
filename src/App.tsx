import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { LanguageProvider } from '@/lib/i18n';
import { ThemeProvider } from '@/lib/theme';
import { AuthProvider } from '@/lib/auth';
import { ToastProvider } from '@/lib/toast';
import { supabaseConfigured } from '@/lib/supabase';
import Layout from '@/components/Layout';
import DbSetupNotice from '@/components/DbSetupNotice';
import Home from '@/pages/Home';
import Marketplace from '@/pages/Marketplace';
import Faq from '@/pages/Faq';
import Contact from '@/pages/Contact';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import Dashboard from '@/pages/Dashboard';
import Privacy from '@/pages/Privacy';
import Terms from '@/pages/Terms';
import Admin from '@/pages/Admin';
import NewYear from '@/pages/NewYear';
import NewYearCard from '@/pages/NewYearCard';
import Cart from '@/pages/Cart';
import Checkout from '@/pages/Checkout';
import Orders from '@/pages/Orders';
import SpinWin from '@/pages/SpinWin';
import PaymentVerification from '@/pages/PaymentVerification';
import NotFound from '@/pages/NotFound';

function FullRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/marketplace" element={<Marketplace />} />
        <Route path="/faq" element={<Faq />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/spin" element={<SpinWin />} />
        <Route path="/verify-payment" element={<PaymentVerification />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/new-year" element={<NewYear />} />
        <Route path="/new-year-card" element={<NewYearCard />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <LanguageProvider>
          {!supabaseConfigured ? (
            <DbSetupNotice />
          ) : (
            <AuthProvider>
              <ToastProvider>
                <FullRoutes />
              </ToastProvider>
            </AuthProvider>
          )}
        </LanguageProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

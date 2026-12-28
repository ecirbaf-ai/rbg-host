import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Home, Store, ShoppingCart, LayoutDashboard, Package, ShieldCheck,
  CircleHelp, PhoneCall, ChevronDown, Sun, Moon, Languages, LogOut, Menu, X, Sparkles, Disc3,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';
import { useLang } from '@/lib/i18n';

const publicNav = [
  { to: '/', icon: Home, key: 'nav.home' },
  { to: '/marketplace', icon: Store, key: 'nav.marketplace' },
  { to: '/spin', icon: Disc3, key: 'nav.spin' },
  { to: '/verify-payment', icon: PhoneCall, key: 'nav.verify' },
  { to: '/new-year', icon: Sparkles, key: 'nav.newyear' },
  { to: '/faq', icon: CircleHelp, key: 'nav.faq' },
  { to: '/contact', icon: PhoneCall, key: 'nav.contact' },
];

const customerNav = [
  { to: '/dashboard', icon: LayoutDashboard, key: 'nav.dashboard' },
  { to: '/orders', icon: Package, key: 'nav.orders' },
  { to: '/cart', icon: ShoppingCart, key: 'nav.cart' },
];

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2">
      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-gold to-gold-dark">
        <Sparkles size={18} className="text-navy-600" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <span className="block text-sm font-bold tracking-wide text-primary">RBG NEW YEAR GIFTS</span>
          <span className="block text-[9px] font-medium uppercase tracking-[0.2em] text-gold">Rebero Business Group</span>
        </div>
      )}
    </Link>
  );
}

export default function Layout() {
  const { user, profile, staff, isAdmin, signOut } = useAuth();
  const { dark, toggle } = useTheme();
  const { lang, setLang, t } = useLang();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const mobileNav = [publicNav[0], publicNav[1], publicNav[2], customerNav[0], customerNav[2]];

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen bg-secondary">
      {/* Sidebar (desktop) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 transform border-r border-subtle bg-card transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'} overflow-y-auto`}
      >
        <div className="flex items-center justify-between p-4">
          <Logo />
          <button className="lg:hidden text-secondary" onClick={() => setOpen(false)} aria-label="Close menu">
            <X size={20} />
          </button>
        </div>
        <nav className="px-3 pb-24">
          {publicNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'bg-gold/15 text-gold' : 'text-secondary hover:bg-navy-500/10 hover:text-primary'
                }`
              }
            >
              <item.icon size={18} />
              {t(item.key)}
            </NavLink>
          ))}
          {user && (
            <>
              <p className="mb-1 mt-4 px-3 text-[10px] font-bold uppercase tracking-widest text-gold">My Account</p>
              {customerNav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive ? 'bg-emerald/20 text-emerald-light' : 'text-secondary hover:bg-navy-500/10 hover:text-primary'
                    }`
                  }
                >
                  <item.icon size={18} />
                  {t(item.key)}
                </NavLink>
              ))}
              {isAdmin && (
                <>
                  <p className="mb-1 mt-4 px-3 text-[10px] font-bold uppercase tracking-widest text-gold">Administration</p>
                  <NavLink
                    to="/admin"
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                        isActive ? 'bg-gold/15 text-gold' : 'text-secondary hover:bg-navy-500/10 hover:text-primary'
                      }`
                    }
                  >
                    <ShieldCheck size={18} />
                    Super Admin
                  </NavLink>
                </>
              )}
            </>
          )}
        </nav>
      </aside>

      {open && <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} />}

      {/* Main */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-subtle bg-card/90 px-4 py-3 backdrop-blur">
          <div className="flex items-center gap-2">
            <button className="rounded-lg p-2 text-secondary hover:text-primary lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
              <Menu size={22} />
            </button>
            <div className="lg:hidden">
              <Logo compact />
            </div>
            <span className="hidden text-xs font-semibold uppercase tracking-[0.25em] text-gold md:block">{t('slogan2')}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={() => setLang(lang === 'en' ? 'rw' : 'en')} className="rounded-lg p-2 text-secondary hover:text-gold" aria-label="Toggle language">
              <span className="flex items-center gap-1 text-xs font-bold"><Languages size={18} />{lang.toUpperCase()}</span>
            </button>
            <button onClick={toggle} className="rounded-lg p-2 text-secondary hover:text-gold" aria-label="Toggle theme">
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {user ? (
              <div className="relative group">
                <button className="flex items-center gap-1 rounded-lg px-2 py-2 text-secondary hover:text-gold" aria-label="Account menu">
                  <ChevronDown size={18} />
                  <span className="hidden max-w-[120px] truncate text-xs font-semibold md:block">{profile?.full_name || staff?.full_name || 'Account'}</span>
                </button>
                <div className="invisible absolute right-0 top-full z-30 w-44 rounded-xl border border-subtle bg-card p-2 opacity-0 shadow-lg transition-all group-hover:visible group-hover:opacity-100">
                  {profile ? (
                    <>
                      <Link to="/dashboard" className="block rounded-lg px-3 py-2 text-sm text-secondary hover:bg-gold/10 hover:text-gold">{t('nav.dashboard')}</Link>
                      <Link to="/orders" className="block rounded-lg px-3 py-2 text-sm text-secondary hover:bg-gold/10 hover:text-gold">My Orders</Link>
                    </>
                  ) : null}
                  {isAdmin && <Link to="/admin" className="block rounded-lg px-3 py-2 text-sm text-secondary hover:bg-gold/10 hover:text-gold">Admin Dashboard</Link>}
                  <button onClick={handleSignOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-red-500/10">
                    <LogOut size={14} /> {t('nav.logout')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login" className="rounded-full px-3 py-1.5 text-xs font-semibold text-gold hover:bg-gold/10">{t('nav.login')}</Link>
                <Link to="/register" className="btn-gold !px-4 !py-1.5 !text-xs">{t('nav.register')}</Link>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 pb-24 lg:pb-8">
          <Outlet />
        </main>

        <footer className="hidden border-t border-subtle bg-card px-6 py-8 lg:block">
          <div className="flex flex-col items-center justify-between gap-3 md:flex-row">
            <div className="text-center md:text-left">
              <p className="text-sm font-bold text-primary">RBG NEW YEAR GIFTS 2027</p>
              <p className="text-xs text-secondary">by Rebero Business Group — Discover. Shop. Celebrate. Share.</p>
            </div>
            <div className="flex gap-4 text-xs text-secondary">
              <Link to="/new-year" className="font-semibold text-gold hover:underline">New Year 2027</Link>
              <a href="tel:0781556904" className="hover:text-gold">0781556904</a>
              <a href="https://wa.me/250781556904" target="_blank" rel="noreferrer" className="hover:text-gold">WhatsApp</a>
              <a href="mailto:reberoremy@gmail.com" className="hover:text-gold">reberoremy@gmail.com</a>
              <Link to="/privacy" className="hover:text-gold">Privacy Policy</Link>
              <Link to="/terms" className="hover:text-gold">Terms and Conditions</Link>
              <Link to="/contact" className="hover:text-gold">{t('nav.contact')}</Link>
            </div>
          </div>
        </footer>
      </div>

      {/* Bottom mobile nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-subtle bg-card/95 backdrop-blur lg:hidden">
        {mobileNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium ${isActive ? 'text-gold' : 'text-secondary'}`
            }
          >
            <item.icon size={20} />
            {t(item.key)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

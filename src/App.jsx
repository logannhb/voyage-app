import { useState, useEffect, createContext, useContext } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link,
  useNavigate,
  useLocation,
} from 'react-router-dom';
import { supabase } from './lib/supabase';
import Trips from './Trips';
import TripView from './TripView';
import {
  Home,
  List,
  FileText,
  Settings,
  LogOut,
  Plus,
  PlaneTakeoff,
  Menu,
  X,
} from 'lucide-react';

// ═══════════════════════════════════════════════════════════════════
// AUTH CONTEXT
// ═══════════════════════════════════════════════════════════════════
const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined); // undefined = loading
  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => setSession(session));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);
  if (session === undefined) return <Loader />;
  return (
    <AuthCtx.Provider value={{ session, user: session?.user }}>
      {children}
    </AuthCtx.Provider>
  );
}

// ═══════════════════════════════════════════════════════════════════
// GLOBAL CSS
// ═══════════════════════════════════════════════════════════════════
const CSS = `
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
html, body, #root { height: 100%; }
body {
  font-family: -apple-system, "SF Pro Display", "SF Pro Text", BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: #070d1a;
  color: #f0f2f5;
  overflow: hidden;
}
::-webkit-scrollbar { width: 4px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: rgba(255,255,255,.15); border-radius: 4px; }
input, select, textarea {
  font-family: inherit;
  background: rgba(255,255,255,.06);
  border: 0.5px solid rgba(255,255,255,.16);
  border-radius: 10px;
  color: #f0f2f5;
  font-size: 14px;
  padding: 10px 13px;
  width: 100%;
  outline: none;
  transition: border-color .2s;
  appearance: none;
  -webkit-appearance: none;
}
input[type="date"], input[type="time"] { color-scheme: dark; }
input[type="checkbox"] { width: 18px; height: 18px; accent-color: #007aff; cursor: pointer; }
input:focus, select:focus, textarea:focus { border-color: rgba(0,122,255,.6); }
input::placeholder, textarea::placeholder { color: rgba(255,255,255,.28); }
select option { background: #1a2035; }
textarea { resize: none; line-height: 1.65; }
button { cursor: pointer; font-family: inherit; }
a { text-decoration: none; }

/* ── Layout ── */
.app-shell {
  display: flex;
  height: 100vh;
  overflow: hidden;
}

/* Sidebar — desktop */
.sidebar {
  width: 260px;
  flex-shrink: 0;
  background: rgba(255,255,255,.03);
  border-right: 0.5px solid rgba(255,255,255,.07);
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  padding: 0 0 16px;
}
.sidebar-logo {
  padding: 20px 20px 16px;
  display: flex;
  align-items: center;
  gap: 10px;
  border-bottom: 0.5px solid rgba(255,255,255,.06);
  margin-bottom: 12px;
}
.sidebar-section { padding: 0 12px; margin-bottom: 8px; }
.sidebar-label {
  font-size: 10px; font-weight: 600; text-transform: uppercase;
  letter-spacing: 1px; color: rgba(255,255,255,.3);
  padding: 0 8px; margin-bottom: 6px;
}
.sidebar-link {
  display: flex; align-items: center; gap: 10px;
  padding: 9px 12px; border-radius: 10px;
  color: rgba(255,255,255,.55); font-size: 14px; font-weight: 500;
  transition: all .18s; width: 100%; background: none; border: none; text-align: left;
}
.sidebar-link:hover { background: rgba(255,255,255,.06); color: #f0f2f5; }
.sidebar-link.active { background: rgba(0,122,255,.15); color: #4da3ff; }
.sidebar-footer {
  margin-top: auto; padding: 12px;
  border-top: 0.5px solid rgba(255,255,255,.06);
}
.user-chip {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 12px; border-radius: 10px;
  background: rgba(255,255,255,.04);
}
.user-avatar {
  width: 32px; height: 32px; border-radius: 50%;
  background: linear-gradient(135deg,#007aff,#30d158);
  display: flex; align-items: center; justify-content: center;
  font-size: 13px; font-weight: 700; color: #fff; flex-shrink: 0;
}

/* Main content */
.main-content {
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

/* Mobile top bar */
.mobile-topbar {
  display: none;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: rgba(7,13,26,.95);
  border-bottom: 0.5px solid rgba(255,255,255,.07);
  flex-shrink: 0;
}

/* Mobile bottom nav */
.mobile-nav {
  display: none;
  height: 70px;
  flex-shrink: 0;
  background: rgba(7,13,26,.95);
  backdrop-filter: blur(20px);
  border-top: 0.5px solid rgba(255,255,255,.08);
  padding-bottom: 4px;
}
.mobile-nav-inner {
  display: flex;
  align-items: center;
  height: 100%;
}
.mobile-nav-btn {
  flex: 1; display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: 3px; background: none; border: none;
  color: rgba(255,255,255,.35); font-size: 10px;
  font-weight: 400; letter-spacing: .1px;
  transition: color .18s; padding-top: 6px; height: 100%;
}
.mobile-nav-btn.active { color: #007aff; font-weight: 600; }

/* Mobile drawer */
.drawer-overlay {
  position: fixed; inset: 0; z-index: 200;
  background: rgba(0,0,0,.7); backdrop-filter: blur(4px);
}
.drawer {
  position: fixed; top: 0; left: 0; bottom: 0;
  width: 280px; z-index: 201;
  background: #0d1528;
  border-right: 0.5px solid rgba(255,255,255,.1);
  display: flex; flex-direction: column;
  animation: slideIn .25s ease;
}
@keyframes slideIn { from { transform: translateX(-100%); } to { transform: translateX(0); } }

@media (max-width: 767px) {
  .sidebar { display: none !important; }
  .mobile-topbar { display: flex; }
  .mobile-nav { display: block; }
}
@media (min-width: 768px) {
  .mobile-topbar, .mobile-nav, .drawer-overlay, .drawer { display: none !important; }
}

/* ── Shared UI ── */
@keyframes fadeUp { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
@keyframes fadeIn { from { opacity:0; } to { opacity:1; } }
.fade-up { animation: fadeUp .3s ease both; }
.fade-in { animation: fadeIn .25s ease both; }

.glass {
  background: rgba(255,255,255,.06);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 0.5px solid rgba(255,255,255,.09);
  border-radius: 16px;
}
`;

// ═══════════════════════════════════════════════════════════════════
// COMPOSANTS UTILITAIRES
// ═══════════════════════════════════════════════════════════════════

function Loader() {
  return (
    <div
      style={{
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#070d1a',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 32, marginBottom: 12 }}>✈️</div>
        <p style={{ color: 'rgba(255,255,255,.4)', fontSize: 13 }}>
          Chargement…
        </p>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// PAGE AUTH — Magic link (email seulement, sans mot de passe)
// ═══════════════════════════════════════════════════════════════════

function Auth() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { session } = useAuth();

  if (session) return <Navigate to="/trips" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin + '/trips' },
    });
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    setSent(true);
    setLoading(false);
  }

  return (
    <div
      style={{
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background:
          'radial-gradient(ellipse at 30% 20%, rgba(0,122,255,.12) 0%, transparent 60%), #070d1a',
        padding: 20,
      }}
    >
      <div className="fade-up" style={{ width: '100%', maxWidth: 400 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <div style={{ fontSize: 42, marginBottom: 10 }}>✈️</div>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: '#f0f2f5' }}>
            TravelFlow
          </h1>
          <p
            style={{
              color: 'rgba(255,255,255,.4)',
              fontSize: 14,
              marginTop: 6,
            }}
          >
            Organisez vos voyages, ensemble.
          </p>
        </div>

        {!sent ? (
          <div className="glass" style={{ padding: 28 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>
              Connexion
            </h2>
            <p
              style={{
                color: 'rgba(255,255,255,.45)',
                fontSize: 13,
                marginBottom: 22,
              }}
            >
              Entrez votre email — nous vous envoyons un lien magique, sans mot
              de passe.
            </p>
            <form onSubmit={handleSubmit}>
              <input
                type="email"
                required
                placeholder="votre@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ marginBottom: 14, fontSize: 15 }}
              />
              {error && (
                <p style={{ color: '#ff453a', fontSize: 13, marginBottom: 12 }}>
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={loading}
                style={{
                  width: '100%',
                  padding: '12px 20px',
                  borderRadius: 12,
                  border: 'none',
                  fontFamily: 'inherit',
                  fontSize: 15,
                  fontWeight: 600,
                  background: loading
                    ? 'rgba(0,122,255,.3)'
                    : 'rgba(0,122,255,.9)',
                  color: '#fff',
                  cursor: loading ? 'wait' : 'pointer',
                  transition: 'background .2s',
                }}
              >
                {loading ? 'Envoi…' : 'Recevoir le lien de connexion'}
              </button>
            </form>
          </div>
        ) : (
          <div className="glass" style={{ padding: 28, textAlign: 'center' }}>
            <div style={{ fontSize: 40, marginBottom: 14 }}>📬</div>
            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>
              Vérifiez votre boîte mail
            </h2>
            <p
              style={{
                color: 'rgba(255,255,255,.45)',
                fontSize: 14,
                lineHeight: 1.6,
              }}
            >
              Un lien de connexion a été envoyé à{' '}
              <strong style={{ color: '#4da3ff' }}>{email}</strong>.<br />
              Cliquez dessus pour accéder à TravelFlow.
            </p>
            <button
              onClick={() => setSent(false)}
              style={{
                marginTop: 20,
                background: 'none',
                border: '0.5px solid rgba(255,255,255,.2)',
                borderRadius: 10,
                color: 'rgba(255,255,255,.5)',
                fontSize: 13,
                padding: '8px 16px',
                fontFamily: 'inherit',
              }}
            >
              Changer d'email
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// PAGE JOIN — Rejoindre un voyage via lien d'invitation
// ═══════════════════════════════════════════════════════════════════

function Join() {
  const { token } = useParams(); // /join/:token
  const { session, user } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState('loading'); // loading | joining | joined | error | need_auth
  const [tripName, setTripName] = useState('');

  useEffect(() => {
    if (!session) {
      setStatus('need_auth');
      return;
    }
    joinTrip();
  }, [session]);

  async function joinTrip() {
    setStatus('joining');
    // Trouver le voyage par token
    const { data: trip, error } = await supabase
      .from('trips')
      .select('id, name, owner_id')
      .eq('invite_token', token)
      .single();
    if (error || !trip) {
      setStatus('error');
      return;
    }
    setTripName(trip.name);

    // Vérifier si déjà membre
    const { data: existing } = await supabase
      .from('trip_members')
      .select('trip_id')
      .eq('trip_id', trip.id)
      .eq('user_id', user.id)
      .single();
    if (existing) {
      navigate(`/trip/${trip.id}`, { replace: true });
      return;
    }

    // Ne pas re-ajouter si c'est le propriétaire
    if (trip.owner_id === user.id) {
      navigate(`/trip/${trip.id}`, { replace: true });
      return;
    }

    // Ajouter comme membre
    const { error: insertError } = await supabase.from('trip_members').insert({
      trip_id: trip.id,
      user_id: user.id,
      email: user.email,
      role: 'editor',
    });
    if (insertError) {
      setStatus('error');
      return;
    }
    setStatus('joined');
    setTimeout(() => navigate(`/trip/${trip.id}`, { replace: true }), 1800);
  }

  if (status === 'need_auth') {
    localStorage.setItem('tf_join_token', token); // mémoriser pour après login
    return <Navigate to="/auth" replace />;
  }

  return (
    <div
      style={{
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#070d1a',
        padding: 20,
      }}
    >
      <div
        className="glass fade-up"
        style={{
          padding: 32,
          maxWidth: 360,
          width: '100%',
          textAlign: 'center',
        }}
      >
        {status === 'loading' || status === 'joining' ? (
          <>
            <div style={{ fontSize: 36, marginBottom: 12 }}>🔗</div>
            <p style={{ color: 'rgba(255,255,255,.6)' }}>
              Connexion au voyage…
            </p>
          </>
        ) : status === 'joined' ? (
          <>
            <div style={{ fontSize: 36, marginBottom: 12 }}>🎉</div>
            <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>
              Vous avez rejoint
            </h2>
            <p style={{ color: '#4da3ff', fontWeight: 600, fontSize: 16 }}>
              {tripName}
            </p>
            <p
              style={{
                color: 'rgba(255,255,255,.4)',
                fontSize: 13,
                marginTop: 8,
              }}
            >
              Redirection en cours…
            </p>
          </>
        ) : (
          <>
            <div style={{ fontSize: 36, marginBottom: 12 }}>⚠️</div>
            <p style={{ color: '#ff453a' }}>Lien invalide ou expiré.</p>
            <button
              onClick={() => navigate('/trips')}
              style={{
                marginTop: 16,
                background: 'rgba(0,122,255,.15)',
                border: '0.5px solid rgba(0,122,255,.3)',
                borderRadius: 10,
                color: '#4da3ff',
                padding: '9px 18px',
                fontFamily: 'inherit',
                fontWeight: 600,
                fontSize: 14,
              }}
            >
              Mes voyages
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// SIDEBAR CONTENT (partagé entre la vraie sidebar et le drawer mobile)
// ═══════════════════════════════════════════════════════════════════

function SidebarContent({ trips, currentTripId, onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  function signOut() {
    supabase.auth.signOut().then(() => navigate('/auth'));
  }
  function go(path) {
    navigate(path);
    onClose?.();
  }

  const initials = user?.email?.[0]?.toUpperCase() || '?';
  const shortEmail =
    user?.email?.length > 24 ? user.email.slice(0, 22) + '…' : user?.email;

  return (
    <>
      {/* Logo */}
      <div className="sidebar-logo">
        <span style={{ fontSize: 22 }}>✈️</span>
        <div>
          <p style={{ fontWeight: 700, fontSize: 16, color: '#f0f2f5' }}>
            TravelFlow
          </p>
          <p style={{ fontSize: 11, color: 'rgba(255,255,255,.3)' }}>
            Vos voyages
          </p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            style={{
              marginLeft: 'auto',
              background: 'none',
              border: 'none',
              color: 'rgba(255,255,255,.4)',
              padding: 4,
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Mes voyages */}
      <div className="sidebar-section">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 6,
          }}
        >
          <span className="sidebar-label">Mes voyages</span>
          <button
            onClick={() => go('/trips')}
            style={{
              background: 'rgba(0,122,255,.15)',
              border: 'none',
              borderRadius: 8,
              color: '#4da3ff',
              padding: '4px 8px',
              fontSize: 12,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Plus size={12} /> Nouveau
          </button>
        </div>

        {trips.length === 0 ? (
          <p
            style={{
              color: 'rgba(255,255,255,.25)',
              fontSize: 13,
              padding: '8px 12px',
            }}
          >
            Aucun voyage
          </p>
        ) : (
          trips.map((t) => (
            <button
              key={t.id}
              onClick={() => go(`/trip/${t.id}`)}
              className={
                'sidebar-link' + (currentTripId === t.id ? ' active' : '')
              }
            >
              <span style={{ fontSize: 18, flexShrink: 0 }}>{t.emoji}</span>
              <span
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  flex: 1,
                }}
              >
                {t.name}
              </span>
            </button>
          ))
        )}
      </div>

      {/* Navigation voyage actuel */}
      {currentTripId && (
        <div className="sidebar-section" style={{ marginTop: 8 }}>
          <p className="sidebar-label">Ce voyage</p>
          {[
            { id: 'dashboard', label: 'Accueil', Icon: Home },
            { id: 'itinerary', label: 'Itinéraire', Icon: List },
            { id: 'docs', label: 'Documents', Icon: FileText },
            { id: 'settings', label: 'Paramètres', Icon: Settings },
          ].map(({ id, label, Icon }) => {
            const active =
              location.hash === `#${id}` ||
              (!location.hash && id === 'dashboard');
            return (
              <button
                key={id}
                onClick={() => {
                  window.location.hash = id;
                  onClose?.();
                }}
                className={'sidebar-link' + (active ? ' active' : '')}
              >
                <Icon size={16} /> {label}
              </button>
            );
          })}
        </div>
      )}

      {/* Footer utilisateur */}
      <div className="sidebar-footer">
        <div className="user-chip">
          <div className="user-avatar">{initials}</div>
          <p
            style={{
              fontSize: 12,
              color: 'rgba(255,255,255,.55)',
              flex: 1,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {shortEmail}
          </p>
          <button
            onClick={signOut}
            title="Déconnexion"
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255,255,255,.35)',
              padding: 4,
              display: 'flex',
            }}
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════
// LAYOUT PRINCIPAL — responsive sidebar/tabs
// ═══════════════════════════════════════════════════════════════════

function AppLayout({ children }) {
  const { session } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [trips, setTrips] = useState([]);
  const [drawer, setDrawer] = useState(false);

  // ID du voyage courant (depuis l'URL /trip/:id)
  const currentTripId = location.pathname.startsWith('/trip/')
    ? location.pathname.split('/')[2]
    : null;

  // Tab actif (hash)
  const [activeTab, setActiveTab] = useState('dashboard');
  useEffect(() => {
    const raw = location.hash.replace('#', '') || 'dashboard';
    setActiveTab(raw);
  }, [location.hash]);

  // Charger la liste des voyages pour la sidebar
  useEffect(() => {
    if (!session) return;
    async function load() {
      const uid = session.user.id;
      const { data: owned } = await supabase
        .from('trips')
        .select('id,name,emoji')
        .eq('owner_id', uid)
        .order('created_at', { ascending: false });
      const { data: memberships } = await supabase
        .from('trip_members')
        .select('trip_id')
        .eq('user_id', uid);
      const memberTripIds = (memberships || []).map((m) => m.trip_id);
      let shared = [];
      if (memberTripIds.length) {
        const { data } = await supabase
          .from('trips')
          .select('id,name,emoji')
          .in('id', memberTripIds)
          .order('created_at', { ascending: false });
        shared = data || [];
      }
      const all = [
        ...(owned || []),
        ...shared.filter((s) => !(owned || []).find((o) => o.id === s.id)),
      ];
      setTrips(all);
    }
    load();
  }, [session, location.pathname]);

  if (!session) return <Navigate to="/auth" replace />;

  const TABS = [
    { id: 'dashboard', label: 'Accueil', Icon: Home },
    { id: 'itinerary', label: 'Itinéraire', Icon: List },
    { id: 'docs', label: 'Docs', Icon: FileText },
    { id: 'settings', label: 'Voyage', Icon: Settings },
  ];

  function goTab(id) {
    window.location.hash = id;
  }

  return (
    <div className="app-shell">
      {/* ── Sidebar desktop ── */}
      <nav className="sidebar">
        <SidebarContent trips={trips} currentTripId={currentTripId} />
      </nav>

      {/* ── Zone principale ── */}
      <div className="main-content">
        {/* Barre mobile haut */}
        <div className="mobile-topbar">
          <button
            onClick={() => setDrawer(true)}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255,255,255,.7)',
              padding: 4,
              display: 'flex',
            }}
          >
            <Menu size={22} />
          </button>
          <p style={{ fontWeight: 700, fontSize: 15, color: '#f0f2f5' }}>
            ✈️ TravelFlow
          </p>
          <div style={{ width: 30 }} />
        </div>

        {/* Contenu */}
        <div style={{ flex: 1, overflow: 'hidden' }}>{children}</div>

        {/* Navigation mobile bas — seulement dans TripView */}
        {currentTripId && (
          <nav className="mobile-nav">
            <div className="mobile-nav-inner">
              {TABS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  onClick={() => goTab(id)}
                  className={
                    'mobile-nav-btn' + (activeTab === id ? ' active' : '')
                  }
                >
                  <Icon size={22} strokeWidth={activeTab === id ? 2.1 : 1.6} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </nav>
        )}
      </div>

      {/* ── Drawer mobile ── */}
      {drawer && (
        <>
          <div className="drawer-overlay" onClick={() => setDrawer(false)} />
          <div className="drawer">
            <SidebarContent
              trips={trips}
              currentTripId={currentTripId}
              onClose={() => setDrawer(false)}
            />
          </div>
        </>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// ROUTER
// ═══════════════════════════════════════════════════════════════════

export default function App() {
  return (
    <>
      <style>{CSS}</style>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route path="/join/:token" element={<Join />} />
            <Route
              element={
                <AppLayout>
                  <Outlet />
                </AppLayout>
              }
            >
              <Route path="/" element={<Navigate to="/trips" replace />} />
              <Route path="/trips" element={<Trips />} />
              <Route path="/trip/:id" element={<TripView />} />
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </>
  );
}

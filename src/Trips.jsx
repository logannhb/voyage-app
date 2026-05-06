import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { useAuth } from './App';
import { Plus, Users, Calendar, Trash2, X, Check, MapPin } from 'lucide-react';

// ═══════════════════════════════════════════════════════════════════
// COMPOSANTS UI LOCAUX
// ═══════════════════════════════════════════════════════════════════

const Glass = ({ children, style = {}, onClick }) => (
  <div
    onClick={onClick}
    style={{
      background: 'rgba(255,255,255,.06)',
      backdropFilter: 'blur(20px)',
      WebkitBackdropFilter: 'blur(20px)',
      border: '0.5px solid rgba(255,255,255,.09)',
      borderRadius: 16,
      ...style,
    }}
  >
    {children}
  </div>
);

function Btn({ children, onClick, variant = 'primary', style = {} }) {
  const v = {
    primary: {
      background: 'rgba(0,122,255,.88)',
      border: 'none',
      color: '#fff',
    },
    ghost: {
      background: 'rgba(255,255,255,.06)',
      border: '0.5px solid rgba(255,255,255,.15)',
      color: 'rgba(255,255,255,.7)',
    },
    danger: {
      background: 'rgba(255,69,58,.12)',
      border: '0.5px solid rgba(255,69,58,.25)',
      color: '#ff453a',
    },
  };
  return (
    <button
      onClick={onClick}
      style={{
        ...v[variant],
        borderRadius: 12,
        padding: '10px 18px',
        fontSize: 14,
        fontWeight: 600,
        fontFamily: 'inherit',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        transition: 'opacity .15s',
        ...style,
      }}
      onMouseEnter={(e) => (e.currentTarget.style.opacity = '.88')}
      onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
    >
      {children}
    </button>
  );
}

const Field = ({ label, children, hint }) => (
  <div style={{ marginBottom: 14 }}>
    <p
      style={{
        fontSize: 12,
        fontWeight: 600,
        color: 'rgba(255,255,255,.5)',
        marginBottom: 6,
      }}
    >
      {label}
    </p>
    {children}
    {hint && (
      <p style={{ fontSize: 11, color: 'rgba(255,255,255,.3)', marginTop: 4 }}>
        {hint}
      </p>
    )}
  </div>
);

const MONTHS = [
  'jan.',
  'fév.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sep.',
  'oct.',
  'nov.',
  'déc.',
];
const fmtDate = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${+d} ${MONTHS[+m - 1]} ${y}`;
};

// Couleurs des voyages (cycle)
const TRIP_GRADIENTS = [
  'linear-gradient(135deg, #007aff 0%, #00c2ff 100%)',
  'linear-gradient(135deg, #30d158 0%, #00b44f 100%)',
  'linear-gradient(135deg, #ff9f0a 0%, #ff6b00 100%)',
  'linear-gradient(135deg, #bf5af2 0%, #7b2fff 100%)',
  'linear-gradient(135deg, #ff453a 0%, #ff2d55 100%)',
  'linear-gradient(135deg, #64d2ff 0%, #007aff 100%)',
];

// ═══════════════════════════════════════════════════════════════════
// TRIPS PAGE
// ═══════════════════════════════════════════════════════════════════

export default function Trips() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  // Form de création
  const EMPTY = {
    name: '',
    emoji: '✈️',
    destination: '',
    start_date: '',
    end_date: '',
  };
  const [form, setForm] = useState(EMPTY);
  const [creating, setCreating] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    loadTrips();
  }, []);

  // Vérifier si l'utilisateur arrive avec un token d'invitation en attente
  useEffect(() => {
    const pending = localStorage.getItem('tf_join_token');
    if (pending) {
      localStorage.removeItem('tf_join_token');
      navigate(`/join/${pending}`);
    }
  }, []);

  async function loadTrips() {
    setLoading(true);
    const { data: owned } = await supabase
      .from('trips')
      .select(
        'id,name,emoji,destination,start_date,end_date,owner_id,created_at'
      )
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false });

    const { data: memberships } = await supabase
      .from('trip_members')
      .select('trip_id')
      .eq('user_id', user.id);
    const memberIds = (memberships || []).map((m) => m.trip_id);

    let shared = [];
    if (memberIds.length) {
      const { data } = await supabase
        .from('trips')
        .select(
          'id,name,emoji,destination,start_date,end_date,owner_id,created_at'
        )
        .in('id', memberIds)
        .order('created_at', { ascending: false });
      shared = data || [];
    }
    const all = [
      ...(owned || []),
      ...shared.filter((s) => !(owned || []).find((o) => o.id === s.id)),
    ];

    // Enrichir avec les membres et les stats
    const enriched = await Promise.all(
      all.map(async (t) => {
        const { count: memberCount } = await supabase
          .from('trip_members')
          .select('*', { count: 'exact', head: true })
          .eq('trip_id', t.id);
        const { count: eventCount } = await supabase
          .from('events')
          .select('*', { count: 'exact', head: true })
          .eq('trip_id', t.id);
        return {
          ...t,
          memberCount: (memberCount || 0) + 1,
          eventCount: eventCount || 0,
        };
      })
    );
    setTrips(enriched);
    setLoading(false);
  }

  async function createTrip() {
    if (!form.name.trim()) return;
    setCreating(true);
    const { data, error } = await supabase
      .from('trips')
      .insert({
        owner_id: user.id,
        name: form.name.trim(),
        emoji: form.emoji || '✈️',
        destination: form.destination,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
      })
      .select()
      .single();
    if (!error && data) {
      setShowCreate(false);
      setForm(EMPTY);
      navigate(`/trip/${data.id}`);
    }
    setCreating(false);
  }

  async function deleteTrip(tripId, e) {
    e.stopPropagation();
    if (!confirm('Supprimer définitivement ce voyage ?')) return;
    await supabase.from('trips').delete().eq('id', tripId);
    setTrips((t) => t.filter((x) => x.id !== tripId));
  }

  const myTrips = trips.filter((t) => t.owner_id === user.id);
  const sharedTrips = trips.filter((t) => t.owner_id !== user.id);

  return (
    <div
      style={{ height: '100%', overflowY: 'auto', padding: '28px 32px 40px' }}
    >
      {/* En-tête */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          marginBottom: 32,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: '#f0f2f5' }}>
            Mes voyages
          </h1>
          <p
            style={{
              color: 'rgba(255,255,255,.4)',
              fontSize: 14,
              marginTop: 4,
            }}
          >
            {trips.length} voyage{trips.length !== 1 ? 's' : ''} · {user.email}
          </p>
        </div>
        <Btn onClick={() => setShowCreate(true)}>
          <Plus size={16} /> Nouveau voyage
        </Btn>
      </div>

      {/* Chargement */}
      {loading && (
        <div style={{ textAlign: 'center', padding: 60 }}>
          <p style={{ color: 'rgba(255,255,255,.4)' }}>Chargement…</p>
        </div>
      )}

      {/* Aucun voyage */}
      {!loading && trips.length === 0 && (
        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
          <div style={{ fontSize: 52, marginBottom: 16 }}>🌍</div>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>
            Votre prochaine aventure commence ici
          </h2>
          <p
            style={{
              color: 'rgba(255,255,255,.4)',
              fontSize: 14,
              marginBottom: 24,
            }}
          >
            Créez votre premier voyage pour planifier, organiser et partager.
          </p>
          <Btn
            onClick={() => setShowCreate(true)}
            style={{ margin: '0 auto', width: 'auto', padding: '12px 28px' }}
          >
            <Plus size={16} /> Créer mon premier voyage
          </Btn>
        </div>
      )}

      {/* Mes voyages */}
      {!loading && myTrips.length > 0 && (
        <>
          <p
            style={{
              fontSize: 11,
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: 0.9,
              color: 'rgba(255,255,255,.3)',
              marginBottom: 14,
            }}
          >
            Créés par moi
          </p>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: 16,
              marginBottom: 32,
            }}
          >
            {myTrips.map((t, i) => (
              <TripCard
                key={t.id}
                trip={t}
                index={i}
                onOpen={() => navigate(`/trip/${t.id}`)}
                onDelete={(e) => deleteTrip(t.id, e)}
                isOwner
              />
            ))}
          </div>
        </>
      )}

      {/* Voyages partagés */}
      {!loading && sharedTrips.length > 0 && (
        <>
          <p
            style={{
              fontSize: 11,
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: 0.9,
              color: 'rgba(255,255,255,.3)',
              marginBottom: 14,
            }}
          >
            Partagés avec moi
          </p>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: 16,
            }}
          >
            {sharedTrips.map((t, i) => (
              <TripCard
                key={t.id}
                trip={t}
                index={i}
                onOpen={() => navigate(`/trip/${t.id}`)}
              />
            ))}
          </div>
        </>
      )}

      {/* Modal création */}
      {showCreate && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 400,
            background: 'rgba(0,0,0,.7)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            className="glass fade-up"
            style={{
              width: '100%',
              maxWidth: 440,
              padding: 28,
              borderRadius: 20,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 22,
              }}
            >
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>Nouveau voyage</h2>
              <button
                onClick={() => setShowCreate(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'rgba(255,255,255,.4)',
                  padding: 4,
                  display: 'flex',
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '72px 1fr',
                gap: 10,
              }}
            >
              <Field label="Emoji">
                <input
                  value={form.emoji}
                  onChange={set('emoji')}
                  style={{
                    textAlign: 'center',
                    fontSize: 24,
                    padding: '8px 4px',
                  }}
                />
              </Field>
              <Field label="Nom du voyage *">
                <input
                  value={form.name}
                  onChange={set('name')}
                  placeholder="Ex: Roadtrip Italie 2026"
                  autoFocus
                />
              </Field>
            </div>
            <Field
              label="Destination"
              hint="Optionnel — visible sur la carte d'accueil"
            >
              <input
                value={form.destination}
                onChange={set('destination')}
                placeholder="Ex: Paris → Milan → Turin"
              />
            </Field>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 10,
              }}
            >
              <Field label="🗓 Date de départ">
                <input
                  type="date"
                  value={form.start_date}
                  onChange={set('start_date')}
                />
              </Field>
              <Field label="🗓 Date de retour">
                <input
                  type="date"
                  value={form.end_date}
                  onChange={set('end_date')}
                />
              </Field>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <Btn onClick={createTrip} style={{ flex: 1 }}>
                {creating ? (
                  '…'
                ) : (
                  <>
                    <Check size={15} /> Créer le voyage
                  </>
                )}
              </Btn>
              <Btn
                onClick={() => setShowCreate(false)}
                variant="ghost"
                style={{ flex: '0 0 auto', padding: '10px 16px' }}
              >
                Annuler
              </Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// CARTE DE VOYAGE
// ═══════════════════════════════════════════════════════════════════
function TripCard({ trip, index, onOpen, onDelete, isOwner }) {
  const gradient = TRIP_GRADIENTS[index % TRIP_GRADIENTS.length];
  const daysLeft = trip.end_date
    ? Math.max(0, Math.ceil((new Date(trip.end_date) - new Date()) / 86400000))
    : null;
  const ongoing =
    trip.start_date &&
    trip.end_date &&
    new Date(trip.start_date) <= new Date() &&
    new Date() <= new Date(trip.end_date);

  return (
    <div
      className="fade-up"
      onClick={onOpen}
      style={{
        borderRadius: 18,
        overflow: 'hidden',
        cursor: 'pointer',
        border: '0.5px solid rgba(255,255,255,.1)',
        background: 'rgba(255,255,255,.04)',
        transition: 'transform .18s',
        animationDelay: `${index * 0.05}s`,
      }}
      onMouseEnter={(e) =>
        (e.currentTarget.style.transform = 'translateY(-2px)')
      }
      onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
    >
      {/* Bandeau coloré */}
      <div
        style={{
          height: 90,
          background: gradient,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 18px',
          position: 'relative',
        }}
      >
        <span style={{ fontSize: 42 }}>{trip.emoji}</span>
        {ongoing && (
          <span
            style={{
              background: 'rgba(0,0,0,.35)',
              color: '#fff',
              fontSize: 11,
              fontWeight: 600,
              padding: '4px 10px',
              borderRadius: 20,
              backdropFilter: 'blur(6px)',
            }}
          >
            ● En cours
          </span>
        )}
        {isOwner && onDelete && (
          <button
            onClick={onDelete}
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              background: 'rgba(0,0,0,.35)',
              border: 'none',
              borderRadius: 8,
              color: 'rgba(255,255,255,.7)',
              padding: '5px 7px',
              display: 'flex',
              backdropFilter: 'blur(6px)',
            }}
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>

      {/* Infos */}
      <div style={{ padding: '14px 16px 16px' }}>
        <p
          style={{
            fontSize: 16,
            fontWeight: 700,
            color: '#f0f2f5',
            marginBottom: 4,
          }}
        >
          {trip.name}
        </p>
        {trip.destination && (
          <p
            style={{
              fontSize: 12,
              color: 'rgba(255,255,255,.45)',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              marginBottom: 10,
            }}
          >
            <MapPin size={11} />
            {trip.destination}
          </p>
        )}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 10,
          }}
        >
          <div style={{ display: 'flex', gap: 14 }}>
            {trip.start_date && (
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,.35)' }}>
                <span
                  style={{
                    display: 'block',
                    fontWeight: 600,
                    color: 'rgba(255,255,255,.6)',
                    fontSize: 12,
                  }}
                >
                  {fmtDate(trip.start_date)}
                </span>
                <span>Départ</span>
              </div>
            )}
            {daysLeft !== null && daysLeft > 0 && !ongoing && (
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,.35)' }}>
                <span
                  style={{
                    display: 'block',
                    fontWeight: 700,
                    color: '#4da3ff',
                    fontSize: 14,
                  }}
                >
                  {daysLeft}j
                </span>
                <span>restants</span>
              </div>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                color: 'rgba(255,255,255,.3)',
                fontSize: 12,
              }}
            >
              <Users size={12} /> {trip.memberCount}
            </span>
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                color: 'rgba(255,255,255,.3)',
                fontSize: 12,
              }}
            >
              {trip.eventCount} étapes
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Globe from 'react-globe.gl';
import { supabase } from './lib/supabase';
import { useAuth } from './App';
import {
  Plane,
  Hotel,
  MapPin,
  Utensils,
  FileText,
  Home,
  List,
  Settings,
  Plus,
  X,
  ChevronLeft,
  Check,
  Trash2,
  Upload,
  PenLine,
  Paperclip,
  Navigation,
  Pencil,
  Users,
  Copy,
  LogOut,
  Crown,
  UserMinus,
} from 'lucide-react';

// ═══════════════════════════════════════════════════════════════════
// TOPOJSON → GEOJSON (embarqué, sans npm)
// ═══════════════════════════════════════════════════════════════════
function topoToGeo(topo, objName) {
  const {
    scale: [sx, sy],
    translate: [tx, ty],
  } = topo.transform;
  const dec = (idx) => {
    const raw = idx < 0 ? [...topo.arcs[~idx]].reverse() : topo.arcs[idx];
    let x = 0,
      y = 0;
    return raw.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [x * sx + tx, y * sy + ty];
    });
  };
  const obj = topo.objects[objName];
  const geoms = obj.type === 'GeometryCollection' ? obj.geometries : [obj];
  return {
    type: 'FeatureCollection',
    features: geoms
      .filter(Boolean)
      .map((g, i) => ({
        type: 'Feature',
        id: g.id ?? i,
        properties: g.properties ?? {},
        geometry:
          g.type === 'Polygon'
            ? {
                type: 'Polygon',
                coordinates: g.arcs.map((r) => r.flatMap((i) => dec(i))),
              }
            : g.type === 'MultiPolygon'
            ? {
                type: 'MultiPolygon',
                coordinates: g.arcs.map((p) =>
                  p.map((r) => r.flatMap((i) => dec(i)))
                ),
              }
            : null,
      }))
      .filter((f) => f.geometry),
  };
}

// ═══════════════════════════════════════════════════════════════════
// UTILITAIRES
// ═══════════════════════════════════════════════════════════════════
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
const DAYS = [
  'Dimanche',
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
];
const fmtDate = (iso) => {
  if (!iso) return '';
  const [, m, d] = iso.split('-');
  return `${+d} ${MONTHS[+m - 1]}`;
};
const fmtLong = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${+d} ${MONTHS[+m - 1]} ${y}`;
};
const todayStr = () => {
  const n = new Date();
  return `${DAYS[n.getDay()]} ${n.getDate()} ${MONTHS[n.getMonth()]}`;
};
const fmtSize = (b) =>
  b < 1024
    ? `${b} o`
    : b < 1048576
    ? `${(b / 1024).toFixed(1)} Ko`
    : `${(b / 1048576).toFixed(1)} Mo`;
const evDate = (ev) => new Date(`${ev.event_date}T${ev.event_time || '23:59'}`);
const getNextEvent = (evs) =>
  [...evs]
    .filter((e) => evDate(e) >= new Date())
    .sort((a, b) => evDate(a) - evDate(b))[0] || null;
const getNextDocEvent = (evs) =>
  [...evs]
    .filter((e) => e.doc_id && evDate(e) >= new Date())
    .sort((a, b) => evDate(a) - evDate(b))[0] || null;

const TYPE_META = {
  vol: {
    label: 'Vol',
    color: '#007aff',
    bg: 'rgba(0,122,255,.15)',
    Icon: Plane,
  },
  hotel: {
    label: 'Hôtel',
    color: '#30d158',
    bg: 'rgba(48,209,88,.15)',
    Icon: Hotel,
  },
  activite: {
    label: 'Activité',
    color: '#ff9f0a',
    bg: 'rgba(255,159,10,.15)',
    Icon: MapPin,
  },
  resto: {
    label: 'Restaurant',
    color: '#ff453a',
    bg: 'rgba(255,69,58,.15)',
    Icon: Utensils,
  },
};

// ═══════════════════════════════════════════════════════════════════
// COMPOSANTS UI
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
const SLabel = ({ children }) => (
  <p
    style={{
      color: 'rgba(255,255,255,.38)',
      fontSize: 11,
      fontWeight: 600,
      textTransform: 'uppercase',
      letterSpacing: 0.9,
      marginBottom: 10,
    }}
  >
    {children}
  </p>
);
const Pill = ({ children, color = '#007aff' }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      padding: '3px 9px',
      borderRadius: 20,
      fontSize: 11,
      fontWeight: 600,
      color,
      background: color + '22',
    }}
  >
    {children}
  </span>
);
const Field = ({ label, hint, children }) => (
  <div style={{ marginBottom: 12 }}>
    <p
      style={{
        color: 'rgba(255,255,255,.55)',
        fontSize: 12,
        fontWeight: 600,
        marginBottom: 6,
      }}
    >
      {label}
    </p>
    {children}
    {hint && (
      <p style={{ color: 'rgba(255,255,255,.25)', fontSize: 11, marginTop: 4 }}>
        {hint}
      </p>
    )}
  </div>
);

function Btn({ children, onClick, variant = 'primary', style = {} }) {
  const v = {
    primary: {
      background: 'rgba(0,122,255,.18)',
      border: '0.5px solid rgba(0,122,255,.35)',
      color: '#4da3ff',
    },
    success: {
      background: 'rgba(48,209,88,.15)',
      border: '0.5px solid rgba(48,209,88,.3)',
      color: '#30d158',
    },
    danger: {
      background: 'rgba(255,69,58,.12)',
      border: '0.5px solid rgba(255,69,58,.25)',
      color: '#ff453a',
    },
    ghost: {
      background: 'rgba(255,255,255,.05)',
      border: '0.5px solid rgba(255,255,255,.12)',
      color: 'rgba(255,255,255,.4)',
    },
    solid: { background: 'rgba(0,122,255,.88)', border: 'none', color: '#fff' },
  };
  return (
    <button
      onClick={onClick}
      style={{
        ...v[variant],
        borderRadius: 12,
        padding: '10px 14px',
        fontSize: 14,
        fontWeight: 600,
        fontFamily: 'inherit',
        cursor: 'pointer',
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        ...style,
      }}
    >
      {children}
    </button>
  );
}
const IconBox = ({ type, size = 44 }) => {
  const m = TYPE_META[type] || TYPE_META.activite;
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.27),
        background: m.bg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <m.Icon size={size * 0.44} color={m.color} strokeWidth={1.8} />
    </div>
  );
};

// Recherche Nominatim
function CityInput({
  value,
  onChange,
  onSelect,
  placeholder = 'Tapez une ville…',
}) {
  const [query, setQuery] = useState(value || '');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef();
  useEffect(() => {
    setQuery(value || '');
  }, [value]);
  async function search(q) {
    if (!q || q.length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
          q
        )}&format=json&limit=7&accept-language=fr&featuretype=settlement`,
        { headers: { 'User-Agent': 'TravelFlow/1.0' }, cache: 'default' }
      );
      const data = await res.json();
      setResults(
        data
          .filter(
            (d) =>
              [
                'city',
                'town',
                'village',
                'municipality',
                'hamlet',
                'administrative',
              ].includes(d.type) || d.class === 'place'
          )
          .slice(0, 6)
          .map((d) => ({
            name: d.name || d.display_name.split(',')[0].trim(),
            country: d.display_name.split(',').slice(-1)[0].trim(),
            lat: parseFloat(d.lat),
            lon: parseFloat(d.lon),
          }))
      );
    } catch {
      setResults([]);
    }
    setLoading(false);
  }
  function handleChange(e) {
    const q = e.target.value;
    setQuery(q);
    onChange(q);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => search(q), 450);
  }
  function pick(c) {
    setQuery(c.name);
    onChange(c.name);
    onSelect(c);
    setResults([]);
  }
  return (
    <div style={{ position: 'relative' }}>
      <input
        value={query}
        onChange={handleChange}
        onBlur={() => setTimeout(() => setResults([]), 200)}
        placeholder={placeholder}
      />
      {loading && (
        <span
          style={{
            position: 'absolute',
            right: 12,
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'rgba(255,255,255,.4)',
            fontSize: 12,
          }}
        >
          ⏳
        </span>
      )}
      {results.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 300,
            background: '#131828',
            border: '0.5px solid rgba(255,255,255,.2)',
            borderRadius: 12,
            overflow: 'hidden',
            maxHeight: 220,
            overflowY: 'auto',
          }}
        >
          {results.map((c, i) => (
            <button
              key={i}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(c);
              }}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                padding: '10px 14px',
                background: 'none',
                border: 'none',
                borderBottom: '0.5px solid rgba(255,255,255,.06)',
                color: '#f5f5f7',
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              <p style={{ fontSize: 14, fontWeight: 600 }}>{c.name}</p>
              <p
                style={{
                  fontSize: 11,
                  color: 'rgba(255,255,255,.4)',
                  marginTop: 2,
                }}
              >
                {c.country}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// GLOBE
// ═══════════════════════════════════════════════════════════════════
function TravelGlobe({ stops, userPos }) {
  const globeRef = useRef();
  const containerRef = useRef();
  const [w, setW] = useState(340);
  const [countries, setCountries] = useState({ features: [] });
  const [camAlt, setCamAlt] = useState(1.0);

  useEffect(() => {
    let ok = true;
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json', {
      cache: 'force-cache',
    })
      .then((r) => r.json())
      .then((w) => {
        if (ok) setCountries(topoToGeo(w, 'countries'));
      })
      .catch(() => {});
    return () => {
      ok = false;
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((e) =>
      setW(Math.round(e[0].contentRect.width))
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    function tick() {
      if (!active) return;
      const pov = globeRef.current?.pointOfView();
      if (pov?.altitude != null) setCamAlt(pov.altitude);
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const g = globeRef.current;
    if (!g || !stops.length) return;
    const lats = stops.map((s) => s.lat),
      lons = stops.map((s) => s.lon);
    const avgLat = lats.reduce((a, b) => a + b) / lats.length;
    const avgLon = lons.reduce((a, b) => a + b) / lons.length;
    const spread = Math.max(
      Math.max(...lats) - Math.min(...lats),
      Math.max(...lons) - Math.min(...lons)
    );
    g.pointOfView(
      { lat: avgLat, lng: avgLon, altitude: Math.max(0.35, spread / 22) },
      600
    );
  }, []);

  const arcsData = stops
    .slice(0, -1)
    .map((s, i) => ({
      startLat: s.lat,
      startLng: s.lon,
      endLat: stops[i + 1].lat,
      endLng: stops[i + 1].lon,
    }));
  const stopsPoints = stops.map((s, i) => ({
    lat: s.lat,
    lng: s.lon,
    city: s.city,
    r: 0.26,
    color: i === 0 ? '#30d158' : i === stops.length - 1 ? '#ff453a' : '#4da3ff',
  }));
  const userPoint = userPos
    ? [
        {
          lat: userPos.lat,
          lng: userPos.lon,
          city: '',
          r: 0.28,
          color: 'rgba(255,255,255,0.95)',
        },
      ]
    : [];
  const allPoints = [...stopsPoints, ...userPoint];
  const labelSize = Math.max(0.15, camAlt * 0.38);
  const arcWidth = Math.max(0.1, camAlt * 0.26);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: 240,
        overflow: 'hidden',
        borderRadius: 12,
        touchAction: 'none',
        background: '#07101e',
      }}
    >
      {w > 0 && (
        <Globe
          ref={globeRef}
          width={w}
          height={240}
          globeImageUrl=""
          globeColor="#0d1a2c"
          atmosphereColor="rgba(45,120,255,0.42)"
          atmosphereAltitude={0.14}
          backgroundColor="rgba(0,0,0,0)"
          backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
          showGraticules={false}
          polygonsData={countries.features}
          polygonCapColor={() => '#1a3226'}
          polygonSideColor={() => 'rgba(26,50,38,0.4)'}
          polygonStrokeColor={() => 'rgba(255,255,255,0.07)'}
          polygonAltitude={0.004}
          arcsData={arcsData}
          arcStartLat="startLat"
          arcStartLng="startLng"
          arcEndLat="endLat"
          arcEndLng="endLng"
          arcColor={() => 'rgba(100,195,255,0.82)'}
          arcDashLength={0.35}
          arcDashGap={0.12}
          arcDashAnimateTime={2000}
          arcStroke={arcWidth}
          arcAltitudeAutoScale={0.22}
          pointsData={allPoints}
          pointLat="lat"
          pointLng="lng"
          pointColor="color"
          pointRadius="r"
          pointAltitude={0.012}
          labelsData={stopsPoints}
          labelLat="lat"
          labelLng="lng"
          labelText="city"
          labelSize={labelSize}
          labelColor="color"
          labelAltitude={0.018}
          labelResolution={2}
          labelIncludeDot={false}
          ringsData={userPoint}
          ringLat="lat"
          ringLng="lng"
          ringColor={() => 'rgba(80,165,255,0.75)'}
          ringMaxRadius={2.5}
          ringPropagationSpeed={2.5}
          ringRepeatPeriod={1100}
          ringAltitude={0.005}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// VISIONNEUSE
// ═══════════════════════════════════════════════════════════════════
function DocViewer({ doc, onClose }) {
  const isImage = doc.mimeType?.startsWith('image/');
  const isPDF = doc.mimeType?.includes('pdf');
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 300,
        background: '#070b18',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          height: 54,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '0 16px',
          borderBottom: '0.5px solid rgba(255,255,255,.08)',
          flexShrink: 0,
        }}
      >
        <button
          onClick={onClose}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            background: 'rgba(0,122,255,.12)',
            border: '0.5px solid rgba(0,122,255,.2)',
            borderRadius: 10,
            color: '#4da3ff',
            fontFamily: 'inherit',
            fontSize: 13,
            fontWeight: 600,
            padding: '7px 12px',
            cursor: 'pointer',
          }}
        >
          <ChevronLeft size={14} />
          Retour
        </button>
        <p
          style={{
            flex: 1,
            color: '#f5f5f7',
            fontSize: 14,
            fontWeight: 600,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {doc.title}
        </p>
        {doc.url && (
          <a
            href={doc.url}
            download={doc.file_name}
            target="_blank"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              background: 'rgba(48,209,88,.12)',
              border: '0.5px solid rgba(48,209,88,.25)',
              borderRadius: 10,
              color: '#30d158',
              fontSize: 12,
              fontWeight: 600,
              padding: '7px 10px',
              textDecoration: 'none',
            }}
          >
            ↓ Sauver
          </a>
        )}
      </div>
      {doc.kind === 'note' ? (
        <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
          <p
            style={{
              color: '#f5f5f7',
              fontSize: 15,
              lineHeight: 1.75,
              whiteSpace: 'pre-wrap',
            }}
          >
            {doc.content}
          </p>
        </div>
      ) : isImage ? (
        <img
          src={doc.url}
          alt={doc.title}
          style={{ flex: 1, objectFit: 'contain', padding: 12 }}
        />
      ) : isPDF ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '10px 16px', flexShrink: 0 }}>
            <a
              href={doc.url}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                background: 'rgba(0,122,255,.18)',
                border: '0.5px solid rgba(0,122,255,.35)',
                borderRadius: 12,
                color: '#4da3ff',
                fontSize: 14,
                fontWeight: 600,
                padding: '11px 14px',
                textDecoration: 'none',
              }}
            >
              Ouvrir dans le navigateur →
            </a>
          </div>
          <object
            data={doc.url}
            type="application/pdf"
            style={{ flex: 1, width: '100%', border: 'none' }}
          >
            <div
              style={{
                padding: 24,
                textAlign: 'center',
                color: 'rgba(255,255,255,.4)',
              }}
            >
              Aperçu non disponible sur iOS.
            </div>
          </object>
        </div>
      ) : (
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <FileText size={48} color="rgba(255,255,255,.3)" />
          <a
            href={doc.url}
            download={doc.file_name}
            style={{ color: '#4da3ff', fontSize: 14, fontWeight: 600 }}
          >
            ↓ Télécharger
          </a>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// CARTE ÉVÉNEMENT
// ═══════════════════════════════════════════════════════════════════
function EventCard({
  ev,
  docs,
  onDelete,
  onSave,
  onAttach,
  onDetach,
  uploading,
}) {
  const [editing, setEditing] = useState(false);
  const [ef, setEF] = useState({
    event_date: ev.event_date,
    event_time: ev.event_time,
    type: ev.type,
    label: ev.label,
    conf: ev.conf || '',
  });
  const setE = (k) => (e) => setEF((f) => ({ ...f, [k]: e.target.value }));
  const m = TYPE_META[ev.type] || TYPE_META.activite;
  const docMeta = ev.doc_id ? docs.find((d) => d.id === ev.doc_id) : null;
  const fileRef = useRef();

  if (editing)
    return (
      <Glass style={{ padding: '14px', marginBottom: 8 }}>
        <SLabel>Modifier l'étape</SLabel>
        <Field label="Type">
          <select value={ef.type} onChange={setE('type')}>
            {Object.entries(TYPE_META).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Description">
          <input value={ef.label} onChange={setE('label')} />
        </Field>
        <div
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}
        >
          <Field label="🗓 Date">
            <input
              type="date"
              value={ef.event_date}
              onChange={setE('event_date')}
            />
          </Field>
          <Field label="⏰ Heure">
            <input
              type="time"
              value={ef.event_time}
              onChange={setE('event_time')}
            />
          </Field>
        </div>
        <Field label="N° confirmation">
          <input value={ef.conf} onChange={setE('conf')} />
        </Field>
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          <Btn
            onClick={() => {
              onSave({ ...ev, ...ef });
              setEditing(false);
            }}
          >
            <Check size={15} />
            Sauvegarder
          </Btn>
          <Btn onClick={() => setEditing(false)} variant="ghost">
            <X size={15} />
            Annuler
          </Btn>
        </div>
      </Glass>
    );

  return (
    <Glass style={{ padding: '13px 14px', marginBottom: 8 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 11 }}>
        <IconBox type={ev.type} size={40} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              marginBottom: 3,
            }}
          >
            <Pill color={m.color}>{m.label}</Pill>
            <span style={{ color: 'rgba(255,255,255,.3)', fontSize: 11 }}>
              {fmtDate(ev.event_date)}
              {ev.event_time ? ` · ${ev.event_time}` : ''}
            </span>
          </div>
          <p
            style={{
              color: '#f5f5f7',
              fontSize: 14,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {ev.label}
          </p>
          {ev.conf && (
            <p
              style={{
                color: 'rgba(255,255,255,.28)',
                fontSize: 11,
                marginTop: 2,
                fontFamily: 'monospace',
              }}
            >
              {ev.conf}
            </p>
          )}
          <div
            style={{
              marginTop: 10,
              paddingTop: 10,
              borderTop: '0.5px solid rgba(255,255,255,.07)',
            }}
          >
            {docMeta ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FileText size={12} color="#ff9f0a" />
                <span
                  style={{
                    color: 'rgba(255,159,10,.9)',
                    fontSize: 12,
                    flex: 1,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {docMeta.file_name || docMeta.title}
                </span>
                <button
                  onClick={onDetach}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'rgba(255,255,255,.3)',
                    cursor: 'pointer',
                    padding: '2px 4px',
                    display: 'flex',
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            ) : (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  style={{ display: 'none' }}
                  onChange={(e) => onAttach(e.target.files?.[0])}
                />
                <button
                  onClick={() => fileRef.current?.click()}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    background: 'none',
                    border: '0.5px dashed rgba(255,255,255,.18)',
                    borderRadius: 8,
                    color: 'rgba(255,255,255,.35)',
                    fontSize: 12,
                    fontFamily: 'inherit',
                    padding: '6px 10px',
                    cursor: 'pointer',
                    width: '100%',
                  }}
                >
                  {uploading ? (
                    <>⏳ Chargement…</>
                  ) : (
                    <>
                      <Paperclip size={12} /> Joindre un PDF
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            flexShrink: 0,
          }}
        >
          <button
            onClick={() => setEditing(true)}
            style={{
              background: 'rgba(0,122,255,.12)',
              border: 'none',
              borderRadius: 8,
              color: '#4da3ff',
              cursor: 'pointer',
              padding: '5px 7px',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <Pencil size={12} />
          </button>
          <button
            onClick={onDelete}
            style={{
              background: 'rgba(255,69,58,.1)',
              border: 'none',
              borderRadius: 8,
              color: '#ff453a',
              cursor: 'pointer',
              padding: '5px 7px',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    </Glass>
  );
}

// ═══════════════════════════════════════════════════════════════════
// HOOK GÉOLOCALISATION
// ═══════════════════════════════════════════════════════════════════
function useGeo() {
  const [data, setData] = useState({
    city: null,
    lat: null,
    lon: null,
    loading: false,
  });
  useEffect(() => {
    if (!navigator.geolocation) return;
    setData((d) => ({ ...d, loading: true }));
    navigator.geolocation.getCurrentPosition(
      async ({ coords: { latitude: lat, longitude: lon } }) => {
        try {
          const r = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&accept-language=fr`,
            { headers: { 'User-Agent': 'TravelFlow/1.0' } }
          );
          const d = await r.json();
          setData({
            city:
              d.address?.city || d.address?.town || d.address?.village || null,
            lat,
            lon,
            loading: false,
          });
        } catch {
          setData({ city: null, lat, lon, loading: false });
        }
      },
      () => setData((d) => ({ ...d, loading: false })),
      { timeout: 7000, maximumAge: 120000 }
    );
  }, []);
  return data;
}

// ═══════════════════════════════════════════════════════════════════
// TRIP VIEW — conteneur principal
// ═══════════════════════════════════════════════════════════════════
export default function TripView() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [trip, setTrip] = useState(null);
  const [stops, setStops] = useState([]);
  const [events, setEvents] = useState([]);
  const [docs, setDocs] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('dashboard');
  const [viewDoc, setViewDoc] = useState(null);
  const [uploading, setUploading] = useState(null);

  const isOwner = trip?.owner_id === user?.id;

  // Sync tab avec hash
  useEffect(() => {
    function syncHash() {
      const raw = window.location.hash.replace('#', '') || 'dashboard';
      setTab(raw);
    }
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  // Charger les données
  useEffect(() => {
    if (id) loadAll();
  }, [id]);

  async function loadAll() {
    setLoading(true);
    const [tripRes, stopsRes, eventsRes, docsRes, membersRes] =
      await Promise.all([
        supabase.from('trips').select('*').eq('id', id).single(),
        supabase.from('stops').select('*').eq('trip_id', id).order('position'),
        supabase
          .from('events')
          .select('*')
          .eq('trip_id', id)
          .order('event_date')
          .order('event_time'),
        supabase
          .from('documents')
          .select('*')
          .eq('trip_id', id)
          .order('created_at'),
        supabase.from('trip_members').select('*').eq('trip_id', id),
      ]);
    if (tripRes.error) {
      navigate('/trips');
      return;
    }
    setTrip(tripRes.data);
    setStops(stopsRes.data || []);
    setEvents(eventsRes.data || []);
    setDocs(docsRes.data || []);
    setMembers(membersRes.data || []);
    setLoading(false);
  }

  // ── Opérations Supabase ─────────────────────────────────────────

  async function saveTrip(patch) {
    await supabase.from('trips').update(patch).eq('id', id);
    setTrip((t) => ({ ...t, ...patch }));
  }

  async function addStop(stopData) {
    const pos = stops.length;
    const { data } = await supabase
      .from('stops')
      .insert({ trip_id: id, ...stopData, position: pos })
      .select()
      .single();
    if (data) setStops((s) => [...s, data]);
  }
  async function updateStop(sid, patch) {
    await supabase.from('stops').update(patch).eq('id', sid);
    setStops((s) => s.map((x) => (x.id === sid ? { ...x, ...patch } : x)));
  }
  async function deleteStop(sid) {
    await supabase.from('stops').delete().eq('id', sid);
    setStops((s) => s.filter((x) => x.id !== sid));
  }

  async function addEvent(evData) {
    const { data } = await supabase
      .from('events')
      .insert({ trip_id: id, ...evData })
      .select()
      .single();
    if (data) setEvents((e) => [...e, data]);
    return data;
  }
  async function updateEvent(eid, patch) {
    await supabase.from('events').update(patch).eq('id', eid);
    setEvents((e) => e.map((x) => (x.id === eid ? { ...x, ...patch } : x)));
  }
  async function deleteEvent(eid) {
    await supabase.from('events').delete().eq('id', eid);
    setEvents((e) => e.filter((x) => x.id !== eid));
  }

  // Upload fichier → Supabase Storage
  async function uploadFile(file, tripId) {
    const path = `${tripId}/${Date.now()}_${file.name.replace(/\s/g, '_')}`;
    const { error } = await supabase.storage
      .from('documents')
      .upload(path, file, { cacheControl: '3600', upsert: false });
    if (error) throw error;
    const {
      data: { publicUrl },
    } = supabase.storage.from('documents').getPublicUrl(path);
    return { path, publicUrl };
  }

  async function addDoc(docData, file = null) {
    let fileMeta = {};
    if (file) {
      const { path, publicUrl } = await uploadFile(file, id);
      fileMeta = {
        file_path: path,
        file_name: file.name,
        file_type: file.type,
        file_size: file.size,
      };
    }
    const { data } = await supabase
      .from('documents')
      .insert({ trip_id: id, ...docData, ...fileMeta, uploaded_by: user.id })
      .select()
      .single();
    if (data) setDocs((d) => [...d, data]);
    return data;
  }
  async function deleteDoc(docId) {
    const doc = docs.find((d) => d.id === docId);
    if (doc?.file_path)
      await supabase.storage.from('documents').remove([doc.file_path]);
    await supabase.from('documents').delete().eq('id', docId);
    setDocs((d) => d.filter((x) => x.id !== docId));
    // Détacher des événements
    setEvents((e) =>
      e.map((x) => (x.doc_id === docId ? { ...x, doc_id: null } : x))
    );
  }

  async function attachDocToEvent(ev, file) {
    setUploading(ev.id);
    try {
      const doc = await addDoc(
        {
          title: file.name.replace(/\.[^.]+$/, ''),
          kind: 'file',
          linked_event_id: ev.id,
        },
        file
      );
      if (doc) {
        await updateEvent(ev.id, { doc_id: doc.id });
      }
    } catch (err) {
      alert('Erreur upload : ' + err.message);
    }
    setUploading(null);
  }
  async function detachDocFromEvent(ev) {
    await updateEvent(ev.id, { doc_id: null });
  }

  // Ouvrir un document
  async function openDoc(docId) {
    const doc = docs.find((d) => d.id === docId);
    if (!doc) return;
    if (doc.kind === 'note') {
      setViewDoc({ ...doc, url: null });
      return;
    }
    if (doc.file_path) {
      const {
        data: { publicUrl },
      } = supabase.storage.from('documents').getPublicUrl(doc.file_path);
      setViewDoc({ ...doc, url: publicUrl, mimeType: doc.file_type });
    }
  }

  // Partage & membres
  function copyInviteLink() {
    const url = `${window.location.origin}/join/${trip.invite_token}`;
    navigator.clipboard
      .writeText(url)
      .then(() => alert('Lien copié ! Envoyez-le à vos compagnons de voyage.'));
  }
  async function removeMember(uid) {
    await supabase
      .from('trip_members')
      .delete()
      .eq('trip_id', id)
      .eq('user_id', uid);
    setMembers((m) => m.filter((x) => x.user_id !== uid));
  }
  async function leaveTrip() {
    if (!confirm('Quitter ce voyage ?')) return;
    await supabase
      .from('trip_members')
      .delete()
      .eq('trip_id', id)
      .eq('user_id', user.id);
    navigate('/trips');
  }

  if (loading)
    return (
      <div
        style={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <p style={{ color: 'rgba(255,255,255,.4)' }}>Chargement du voyage…</p>
      </div>
    );
  if (!trip) return null;

  const geo = useGeo?.();
  const nextEv = getNextEvent(events);
  const nextDocEv = getNextDocEvent(events);
  const nextDocMeta = nextDocEv
    ? docs.find((d) => d.id === nextDocEv.doc_id)
    : null;

  const PANELS = {
    dashboard: (
      <Dashboard
        trip={trip}
        stops={stops}
        events={events}
        docs={docs}
        nextEv={nextEv}
        nextDocEv={nextDocEv}
        nextDocMeta={nextDocMeta}
        onOpenDoc={openDoc}
      />
    ),
    itinerary: (
      <Itinerary
        events={events}
        docs={docs}
        onAdd={addEvent}
        onUpdate={updateEvent}
        onDelete={deleteEvent}
        onAttach={attachDocToEvent}
        onDetach={detachDocFromEvent}
        uploading={uploading}
        onAddDoc={addDoc}
      />
    ),
    docs: (
      <DocsTab
        docs={docs}
        onAdd={addDoc}
        onDelete={deleteDoc}
        onOpen={openDoc}
      />
    ),
    settings: (
      <SettingsTab
        trip={trip}
        stops={stops}
        members={members}
        isOwner={isOwner}
        user={user}
        onSaveTrip={saveTrip}
        onAddStop={addStop}
        onUpdateStop={updateStop}
        onDeleteStop={deleteStop}
        onCopyLink={copyInviteLink}
        onRemoveMember={removeMember}
        onLeave={leaveTrip}
      />
    ),
  };

  return (
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Contenu */}
      <div style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>
        <div
          style={{
            height: '100%',
            overflowY: 'auto',
            background:
              'radial-gradient(ellipse at 70% 0%, rgba(0,122,255,.07) 0%, transparent 50%), #070d1a',
          }}
        >
          <div
            style={{
              maxWidth: 680,
              margin: '0 auto',
              padding: '20px 20px 40px',
            }}
          >
            {PANELS[tab] || PANELS.dashboard}
          </div>
        </div>
        {viewDoc && (
          <DocViewer doc={viewDoc} onClose={() => setViewDoc(null)} />
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// ONGLET DASHBOARD
// ═══════════════════════════════════════════════════════════════════
function Dashboard({
  trip,
  stops,
  events,
  docs,
  nextEv,
  nextDocEv,
  nextDocMeta,
  onOpenDoc,
}) {
  const geo = useGeo();
  const daysLeft = trip.end_date
    ? Math.max(0, Math.ceil((new Date(trip.end_date) - new Date()) / 86400000))
    : null;
  const stats = [
    {
      label: 'Jours restants',
      val: daysLeft ?? '—',
      emoji: '📅',
      color: '#007aff',
    },
    {
      label: 'Vols',
      val: events.filter((e) => e.type === 'vol').length,
      emoji: '✈️',
      color: '#30d158',
    },
    {
      label: 'Hôtels',
      val: events.filter((e) => e.type === 'hotel').length,
      emoji: '🏨',
      color: '#ff9f0a',
    },
    {
      label: 'Activités',
      val: events.filter((e) => e.type === 'activite').length,
      emoji: '🗺',
      color: '#bf5af2',
    },
  ];
  const dep = stops[0],
    arr = stops[stops.length - 1];

  return (
    <>
      {/* En-tête */}
      <div className="fade-up" style={{ marginBottom: 20 }}>
        <p
          style={{
            color: 'rgba(255,255,255,.38)',
            fontSize: 12,
            fontWeight: 500,
            textTransform: 'uppercase',
            letterSpacing: 1,
          }}
        >
          {todayStr()}
        </p>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginTop: 4,
          }}
        >
          {geo?.city && <Navigation size={14} color="#30d158" />}
          <h1 style={{ fontSize: 24, fontWeight: 700, color: '#f0f2f5' }}>
            {geo?.loading
              ? 'Localisation…'
              : geo?.city || `${trip.emoji} ${trip.name}`}
          </h1>
        </div>
        {geo?.city && (
          <p
            style={{
              color: 'rgba(255,255,255,.38)',
              fontSize: 13,
              marginTop: 2,
            }}
          >
            {trip.emoji} {trip.name}
          </p>
        )}
        {dep && arr && (
          <p
            style={{
              color: 'rgba(255,255,255,.25)',
              fontSize: 12,
              marginTop: 3,
            }}
          >
            📍 {dep.city} → {arr.city}
            {trip.has_return &&
              trip.return_city &&
              ` · retour depuis ${trip.return_city}`}
          </p>
        )}
      </div>

      {/* Globe */}
      {stops.length >= 2 && (
        <Glass
          className="fade-up"
          style={{
            padding: '14px 12px 10px',
            marginBottom: 14,
            animationDelay: '.04s',
          }}
        >
          <SLabel>Itinéraire</SLabel>
          <TravelGlobe
            stops={stops}
            userPos={geo?.lat ? { lat: geo.lat, lon: geo.lon } : null}
          />
          {geo?.city && (
            <p
              style={{
                color: 'rgba(100,180,255,.65)',
                fontSize: 11,
                textAlign: 'center',
                marginTop: 6,
              }}
            >
              ● Vous êtes à {geo.city}
            </p>
          )}
        </Glass>
      )}

      {/* Prochain événement */}
      <Glass
        className="fade-up"
        style={{ padding: 16, marginBottom: 12, animationDelay: '.08s' }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <SLabel>Prochain événement</SLabel>
          {nextEv && <Pill color="#30d158">● À venir</Pill>}
        </div>
        {nextEv ? (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <IconBox type={nextEv.type} size={46} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p
                  style={{
                    color: '#f5f5f7',
                    fontSize: 15,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {nextEv.label}
                </p>
                <p
                  style={{
                    color: 'rgba(255,255,255,.4)',
                    fontSize: 12,
                    marginTop: 3,
                  }}
                >
                  {fmtDate(nextEv.event_date)}
                  {nextEv.event_time ? ` · ${nextEv.event_time}` : ''}
                </p>
              </div>
            </div>
            {nextEv.conf && (
              <div
                style={{
                  borderTop: '0.5px solid rgba(255,255,255,.08)',
                  marginTop: 12,
                  paddingTop: 12,
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ color: 'rgba(255,255,255,.32)', fontSize: 12 }}>
                  Confirmation
                </span>
                <span
                  style={{
                    color: '#4da3ff',
                    fontSize: 13,
                    fontWeight: 600,
                    fontFamily: 'monospace',
                  }}
                >
                  {nextEv.conf}
                </span>
              </div>
            )}
          </>
        ) : (
          <p style={{ color: 'rgba(255,255,255,.3)', fontSize: 13 }}>
            Aucun événement à venir.
          </p>
        )}
      </Glass>

      {/* Stats */}
      <div
        className="fade-up"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4,1fr)',
          gap: 8,
          marginBottom: 12,
          animationDelay: '.12s',
        }}
      >
        {stats.map((s) => (
          <Glass
            key={s.label}
            style={{
              padding: '12px',
              background: s.color + '12',
              textAlign: 'center',
            }}
          >
            <span style={{ fontSize: 18 }}>{s.emoji}</span>
            <p
              style={{
                color: s.color,
                fontSize: 22,
                fontWeight: 700,
                marginTop: 4,
                lineHeight: 1,
              }}
            >
              {s.val}
            </p>
            <p
              style={{
                color: 'rgba(255,255,255,.32)',
                fontSize: 10,
                marginTop: 3,
              }}
            >
              {s.label}
            </p>
          </Glass>
        ))}
      </div>

      {/* Prochain document */}
      <Glass
        className="fade-up"
        style={{ padding: 14, animationDelay: '.16s' }}
      >
        <SLabel>Prochain document à utiliser</SLabel>
        {nextDocMeta ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: 'rgba(255,69,58,.14)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <FileText size={18} color="#ff6b63" strokeWidth={1.6} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ color: '#f5f5f7', fontSize: 14, fontWeight: 600 }}>
                {nextDocMeta.title}
              </p>
              <p
                style={{
                  color: 'rgba(255,255,255,.35)',
                  fontSize: 12,
                  marginTop: 2,
                }}
              >
                {nextDocEv?.label}
              </p>
              <p
                style={{
                  color: 'rgba(255,255,255,.22)',
                  fontSize: 11,
                  marginTop: 1,
                }}
              >
                {fmtDate(nextDocEv?.event_date)}
                {nextDocEv?.event_time ? ` · ${nextDocEv.event_time}` : ''}
              </p>
            </div>
            <button
              onClick={() => onOpenDoc(nextDocMeta.id)}
              style={{
                background: 'rgba(0,122,255,.15)',
                border: '0.5px solid rgba(0,122,255,.3)',
                borderRadius: 10,
                color: '#4da3ff',
                fontSize: 12,
                fontWeight: 600,
                padding: '7px 11px',
                cursor: 'pointer',
                fontFamily: 'inherit',
                flexShrink: 0,
              }}
            >
              Ouvrir →
            </button>
          </div>
        ) : (
          <p
            style={{
              color: 'rgba(255,255,255,.25)',
              fontSize: 12,
              textAlign: 'center',
              padding: '4px 0',
            }}
          >
            📎 Attachez des docs à vos activités dans l'onglet Itinéraire
          </p>
        )}
      </Glass>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════
// ONGLET ITINÉRAIRE
// ═══════════════════════════════════════════════════════════════════
function Itinerary({
  events,
  docs,
  onAdd,
  onUpdate,
  onDelete,
  onAttach,
  onDetach,
  uploading,
  onAddDoc,
}) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    event_date: '',
    event_time: '',
    type: 'vol',
    label: '',
    conf: '',
  });
  const [pendingName, setPendingName] = useState('');
  const pendingFile = useRef(null);
  const newDocRef = useRef();
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function add() {
    if (!form.label.trim() || !form.event_date) return;
    const ev = await onAdd({ ...form });
    if (ev && pendingFile.current) {
      await onAttach(ev, pendingFile.current);
    }
    setForm({
      event_date: '',
      event_time: '',
      type: 'vol',
      label: '',
      conf: '',
    });
    pendingFile.current = null;
    setPendingName('');
    setShowForm(false);
  }

  const sorted = [...events].sort(
    (a, b) =>
      a.event_date.localeCompare(b.event_date) ||
      a.event_time.localeCompare(b.event_time)
  );

  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ color: '#f0f2f5', fontSize: 22, fontWeight: 700 }}>
          Itinéraire
        </h2>
        <p
          style={{ color: 'rgba(255,255,255,.38)', fontSize: 13, marginTop: 3 }}
        >
          {events.length} étape{events.length !== 1 ? 's' : ''}
        </p>
      </div>
      {sorted.map((ev) => (
        <EventCard
          key={ev.id}
          ev={ev}
          docs={docs}
          uploading={uploading === ev.id}
          onDelete={() => onDelete(ev.id)}
          onSave={(updated) =>
            onUpdate(ev.id, {
              event_date: updated.event_date,
              event_time: updated.event_time,
              type: updated.type,
              label: updated.label,
              conf: updated.conf,
            })
          }
          onAttach={(file) => onAttach(ev, file)}
          onDetach={() => onDetach(ev)}
        />
      ))}
      {showForm && (
        <Glass className="fade-up" style={{ padding: 16, marginBottom: 10 }}>
          <SLabel>Nouvelle étape</SLabel>
          <Field label="Type">
            <select value={form.type} onChange={set('type')}>
              {Object.entries(TYPE_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Description">
            <input
              placeholder="Ex: Vol Paris → Nice"
              value={form.label}
              onChange={set('label')}
            />
          </Field>
          <div
            style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}
          >
            <Field label="🗓 Date">
              <input
                type="date"
                value={form.event_date}
                onChange={set('event_date')}
              />
            </Field>
            <Field label="⏰ Heure">
              <input
                type="time"
                value={form.event_time}
                onChange={set('event_time')}
              />
            </Field>
          </div>
          <Field label="N° confirmation" hint="Optionnel">
            <input
              placeholder="Ex: AF-2291"
              value={form.conf}
              onChange={set('conf')}
            />
          </Field>
          <Field label="📎 Document joint" hint="Optionnel">
            <input
              ref={newDocRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              style={{ display: 'none' }}
              onChange={(e) => {
                pendingFile.current = e.target.files?.[0] || null;
                setPendingName(e.target.files?.[0]?.name || '');
                e.target.value = '';
              }}
            />
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => newDocRef.current?.click()}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 7,
                  width: '100%',
                  background: 'rgba(255,255,255,.05)',
                  border: `0.5px dashed ${
                    pendingName ? 'rgba(255,159,10,.5)' : 'rgba(255,255,255,.2)'
                  }`,
                  borderRadius: 12,
                  color: pendingName ? '#ff9f0a' : 'rgba(255,255,255,.35)',
                  fontSize: 14,
                  fontFamily: 'inherit',
                  padding: '11px 14px',
                  cursor: 'pointer',
                }}
              >
                <Paperclip size={15} />
                {pendingName || 'Joindre un PDF ou une image'}
              </button>
              {pendingName && (
                <button
                  onClick={() => {
                    pendingFile.current = null;
                    setPendingName('');
                  }}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'rgba(255,255,255,.4)',
                    cursor: 'pointer',
                    display: 'flex',
                  }}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </Field>
          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <Btn onClick={add}>
              <Check size={15} />
              Ajouter
            </Btn>
            <Btn
              onClick={() => {
                setShowForm(false);
                pendingFile.current = null;
                setPendingName('');
              }}
              variant="ghost"
            >
              <X size={15} />
              Annuler
            </Btn>
          </div>
        </Glass>
      )}
      <Btn onClick={() => setShowForm((s) => !s)} style={{ marginTop: 4 }}>
        <Plus size={16} />
        Ajouter une étape
      </Btn>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════
// ONGLET DOCUMENTS
// ═══════════════════════════════════════════════════════════════════
function DocsTab({ docs, onAdd, onDelete, onOpen }) {
  const [loading, setLoading] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [note, setNote] = useState({ title: '', content: '' });
  const fileRef = useRef();

  async function handleUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      await onAdd(
        { title: file.name.replace(/\.[^.]+$/, ''), kind: 'file' },
        file
      );
    } catch (err) {
      alert('Erreur : ' + err.message);
    }
    setLoading(false);
    e.target.value = '';
  }
  async function addNote() {
    if (!note.title.trim()) return;
    await onAdd({ title: note.title, kind: 'note', content: note.content });
    setNote({ title: '', content: '' });
    setShowNote(false);
  }

  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ color: '#f0f2f5', fontSize: 22, fontWeight: 700 }}>
          Documents
        </h2>
        <p
          style={{ color: 'rgba(255,255,255,.38)', fontSize: 13, marginTop: 3 }}
        >
          PDFs & notes synchronisés avec votre équipe
        </p>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 10,
          marginBottom: 14,
        }}
      >
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          style={{ display: 'none' }}
          onChange={handleUpload}
        />
        <Btn onClick={() => fileRef.current?.click()}>
          <Upload size={15} />
          {loading ? 'Chargement…' : 'Importer PDF'}
        </Btn>
        <Btn onClick={() => setShowNote((s) => !s)} variant="ghost">
          <PenLine size={15} />
          Note texte
        </Btn>
      </div>
      {showNote && (
        <Glass className="fade-up" style={{ padding: 16, marginBottom: 12 }}>
          <SLabel>Nouvelle note</SLabel>
          <Field label="Titre">
            <input
              placeholder="Ex: Code Airbnb…"
              value={note.title}
              onChange={(e) =>
                setNote((f) => ({ ...f, title: e.target.value }))
              }
            />
          </Field>
          <Field label="Contenu">
            <textarea
              rows={4}
              value={note.content}
              onChange={(e) =>
                setNote((f) => ({ ...f, content: e.target.value }))
              }
            />
          </Field>
          <div style={{ display: 'flex', gap: 8 }}>
            <Btn onClick={addNote}>
              <Check size={14} />
              Sauvegarder
            </Btn>
            <Btn onClick={() => setShowNote(false)} variant="ghost">
              <X size={14} />
              Annuler
            </Btn>
          </div>
        </Glass>
      )}
      {docs.length === 0 && !showNote && (
        <Glass style={{ padding: 28, textAlign: 'center' }}>
          <FileText
            size={32}
            color="rgba(255,255,255,.18)"
            style={{ margin: '0 auto 10px' }}
          />
          <p
            style={{
              color: 'rgba(255,255,255,.28)',
              fontSize: 14,
              lineHeight: 1.6,
            }}
          >
            Aucun document.
            <br />
            Importez vos PDFs ou ajoutez des notes.
          </p>
        </Glass>
      )}
      {docs.map((doc, i) => (
        <Glass
          key={doc.id}
          className="fade-up"
          style={{
            padding: 14,
            marginBottom: 8,
            cursor: 'pointer',
            animationDelay: `${i * 0.04}s`,
          }}
          onClick={() => onOpen(doc.id)}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                flexShrink: 0,
                background:
                  doc.kind === 'note'
                    ? 'rgba(191,90,242,.15)'
                    : 'rgba(255,69,58,.14)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {doc.kind === 'note' ? (
                <PenLine size={18} color="#bf5af2" strokeWidth={1.6} />
              ) : (
                <FileText size={18} color="#ff6b63" strokeWidth={1.6} />
              )}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ color: '#f5f5f7', fontSize: 14, fontWeight: 600 }}>
                {doc.title}
              </p>
              <p
                style={{
                  color: 'rgba(255,255,255,.32)',
                  fontSize: 11,
                  marginTop: 2,
                }}
              >
                {doc.kind === 'file'
                  ? `${doc.file_name} · ${fmtSize(doc.file_size)}`
                  : 'Note'}{' '}
                · {new Date(doc.created_at).toLocaleDateString('fr-FR')}
              </p>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete(doc.id);
              }}
              style={{
                background: 'rgba(255,69,58,.1)',
                border: 'none',
                borderRadius: 8,
                color: '#ff453a',
                cursor: 'pointer',
                padding: '5px 7px',
                display: 'flex',
              }}
            >
              <Trash2 size={13} />
            </button>
          </div>
        </Glass>
      ))}
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════
// ONGLET PARAMÈTRES + COLLABORATION
// ═══════════════════════════════════════════════════════════════════
function SettingsTab({
  trip,
  stops,
  members,
  isOwner,
  user,
  onSaveTrip,
  onAddStop,
  onUpdateStop,
  onDeleteStop,
  onCopyLink,
  onRemoveMember,
  onLeave,
}) {
  const allMembers = [
    {
      user_id: trip.owner_id,
      email: trip.owner_email || 'Propriétaire',
      role: 'owner',
    },
    ...members.filter((m) => m.user_id !== trip.owner_id),
  ];

  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <h2 style={{ color: '#f0f2f5', fontSize: 22, fontWeight: 700 }}>
          Paramètres
        </h2>
      </div>

      {/* Infos voyage */}
      <Glass className="fade-up" style={{ padding: 16, marginBottom: 12 }}>
        <SLabel>Informations du voyage</SLabel>
        <div
          style={{ display: 'grid', gridTemplateColumns: '72px 1fr', gap: 10 }}
        >
          <Field label="Emoji">
            <input
              value={trip.emoji || '✈️'}
              onChange={(e) => onSaveTrip({ emoji: e.target.value })}
              style={{ textAlign: 'center', fontSize: 22, padding: '8px 4px' }}
            />
          </Field>
          <Field label="Nom">
            <input
              value={trip.name || ''}
              onChange={(e) => onSaveTrip({ name: e.target.value })}
              placeholder="Nom du voyage"
            />
          </Field>
        </div>
        <Field label="Destination">
          <input
            value={trip.destination || ''}
            onChange={(e) => onSaveTrip({ destination: e.target.value })}
            placeholder="Ex: Paris → Milan"
          />
        </Field>
        <div
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}
        >
          <Field label="🗓 Départ">
            <input
              type="date"
              value={trip.start_date || ''}
              onChange={(e) => onSaveTrip({ start_date: e.target.value })}
            />
          </Field>
          <Field label="🗓 Retour">
            <input
              type="date"
              value={trip.end_date || ''}
              onChange={(e) => onSaveTrip({ end_date: e.target.value })}
            />
          </Field>
        </div>
      </Glass>

      {/* Retour différent */}
      <Glass
        className="fade-up"
        style={{ padding: 16, marginBottom: 12, animationDelay: '.04s' }}
      >
        <SLabel>Option retour</SLabel>
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            cursor: 'pointer',
            marginBottom: trip.has_return ? 14 : 0,
          }}
        >
          <input
            type="checkbox"
            checked={trip.has_return || false}
            onChange={(e) => onSaveTrip({ has_return: e.target.checked })}
            style={{ width: 22, height: 22, flexShrink: 0 }}
          />
          <div>
            <p style={{ color: '#f0f2f5', fontSize: 14, fontWeight: 500 }}>
              Retour depuis une ville différente
            </p>
            <p
              style={{
                color: 'rgba(255,255,255,.3)',
                fontSize: 12,
                marginTop: 2,
              }}
            >
              Ex: départ Paris → Milan, retour Turin → Paris
            </p>
          </div>
        </label>
        {trip.has_return && (
          <div
            style={{
              paddingTop: 14,
              borderTop: '0.5px solid rgba(255,255,255,.08)',
            }}
          >
            <Field label="Ville de retour">
              <CityInput
                value={trip.return_city || ''}
                onChange={(v) => onSaveTrip({ return_city: v })}
                onSelect={(c) => onSaveTrip({ return_city: c.name })}
                placeholder="Ex: Turin"
              />
            </Field>
            <Field label="🗓 Date du vol retour">
              <input
                type="date"
                value={trip.return_date || ''}
                onChange={(e) => onSaveTrip({ return_date: e.target.value })}
              />
            </Field>
          </div>
        )}
      </Glass>

      {/* Escales */}
      <Glass
        className="fade-up"
        style={{ padding: 16, marginBottom: 12, animationDelay: '.08s' }}
      >
        <SLabel>Escales (globe)</SLabel>
        {stops.map((stop, i) => (
          <div
            key={stop.id}
            style={{
              marginBottom: 10,
              background: 'rgba(255,255,255,.04)',
              borderRadius: 14,
              padding: 12,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginBottom: 8,
              }}
            >
              <span
                style={{
                  color: 'rgba(255,255,255,.4)',
                  fontSize: 20,
                  minWidth: 24,
                }}
              >
                📍
              </span>
              <div style={{ flex: 1 }}>
                <CityInput
                  value={stop.city || ''}
                  onChange={(v) => onUpdateStop(stop.id, { city: v })}
                  onSelect={(c) =>
                    onUpdateStop(stop.id, {
                      city: c.name,
                      lat: c.lat,
                      lon: c.lon,
                    })
                  }
                  placeholder="Ville…"
                />
              </div>
              <button
                onClick={() => onDeleteStop(stop.id)}
                style={{
                  background: 'rgba(255,69,58,.12)',
                  border: 'none',
                  borderRadius: 8,
                  color: '#ff453a',
                  cursor: 'pointer',
                  padding: '7px 9px',
                  display: 'flex',
                  flexShrink: 0,
                }}
              >
                <X size={13} />
              </button>
            </div>
            <Field label="🗓 Date">
              <input
                type="date"
                value={stop.stop_date || ''}
                onChange={(e) =>
                  onUpdateStop(stop.id, { stop_date: e.target.value })
                }
              />
            </Field>
          </div>
        ))}
        <Btn
          onClick={() =>
            onAddStop({ city: '', lat: 48.856, lon: 2.352, stop_date: '' })
          }
          variant="ghost"
          style={{ marginTop: 4 }}
        >
          <Plus size={14} />
          Ajouter une escale
        </Btn>
      </Glass>

      {/* Collaboration */}
      <Glass
        className="fade-up"
        style={{ padding: 16, marginBottom: 12, animationDelay: '.12s' }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14,
          }}
        >
          <SLabel>Membres du voyage</SLabel>
          <button
            onClick={onCopyLink}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(0,122,255,.15)',
              border: '0.5px solid rgba(0,122,255,.3)',
              borderRadius: 10,
              color: '#4da3ff',
              fontSize: 12,
              fontWeight: 600,
              padding: '6px 12px',
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            <Copy size={12} />
            Copier l'invitation
          </button>
        </div>
        <p
          style={{
            color: 'rgba(255,255,255,.28)',
            fontSize: 12,
            marginBottom: 14,
          }}
        >
          Partagez le lien d'invitation pour que vos compagnons rejoignent ce
          voyage.
        </p>
        {allMembers.map((m) => (
          <div
            key={m.user_id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 0',
              borderBottom: '0.5px solid rgba(255,255,255,.06)',
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: 'linear-gradient(135deg,#007aff,#30d158)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 13,
                fontWeight: 700,
                color: '#fff',
                flexShrink: 0,
              }}
            >
              {(m.email || '?')[0].toUpperCase()}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p
                style={{
                  color: '#f0f2f5',
                  fontSize: 13,
                  fontWeight: 500,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {m.email}
              </p>
              <p
                style={{
                  color: 'rgba(255,255,255,.35)',
                  fontSize: 11,
                  marginTop: 1,
                }}
              >
                {m.role === 'owner' ? 'Propriétaire' : 'Éditeur'}
              </p>
            </div>
            {m.role === 'owner' && <Crown size={14} color="#ff9f0a" />}
            {isOwner && m.role !== 'owner' && (
              <button
                onClick={() => onRemoveMember(m.user_id)}
                style={{
                  background: 'rgba(255,69,58,.1)',
                  border: 'none',
                  borderRadius: 8,
                  color: '#ff453a',
                  cursor: 'pointer',
                  padding: '5px 7px',
                  display: 'flex',
                }}
              >
                <UserMinus size={13} />
              </button>
            )}
          </div>
        ))}
        {!isOwner && (
          <button
            onClick={onLeave}
            style={{
              marginTop: 14,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(255,69,58,.1)',
              border: '0.5px solid rgba(255,69,58,.25)',
              borderRadius: 10,
              color: '#ff453a',
              fontSize: 13,
              fontWeight: 600,
              padding: '8px 14px',
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            <LogOut size={13} />
            Quitter ce voyage
          </button>
        )}
      </Glass>
    </>
  );
}

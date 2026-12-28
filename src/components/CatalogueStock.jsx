import React, { useMemo, useState, useEffect } from 'react';
import { FAMILLES, SOUS_FAMILLES, familleDe, sousFamilleDe } from '../catalogue';

const ORANGE = '#f97316';
const PAGE = 48;

const norm = (s) =>
  String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const palette = (dark) => ({
  bg: dark ? '#0b1220' : '#f4f6fa',
  card: dark ? '#111b2e' : '#ffffff',
  card2: dark ? '#16233a' : '#f1f4f9',
  border: dark ? 'rgba(255,255,255,.08)' : 'rgba(15,23,42,.10)',
  text: dark ? '#e8edf7' : '#0f172a',
  sub: dark ? '#93a1bb' : '#5b6b85',
  shadow: dark ? '0 6px 24px rgba(0,0,0,.35)' : '0 6px 24px rgba(15,23,42,.08)',
});

const prixTxt = (p) => `${(Number(p.prixVente) || 0).toLocaleString('fr-FR')} FCFA`;

function etat(p) {
  const q = Number(p.quantiteStock) || 0;
  const seuil = Number(p.seuilAlerte) || 1;
  if (q <= 0) return { cle: 'rupture', label: 'Rupture', couleur: '#ef4444' };
  if (q <= seuil) return { cle: 'bas', label: 'Stock bas', couleur: '#f59e0b' };
  return { cle: 'ok', label: 'En stock', couleur: '#22c55e' };
}

function Photo({ code, grand, size, radius = 12, couleur = ORANGE, emoji = '📦' }) {
  const [ko, setKo] = useState(false);
  useEffect(() => setKo(false), [code]);
  const src = `/produits/${grand ? 'grand/' : ''}${code}.jpg`;
  if (!code || ko)
    return (
      <div style={{ width: size, height: size, borderRadius: radius, display: 'grid', placeItems: 'center',
        fontSize: size * 0.4, background: `${couleur}22`, color: couleur, flexShrink: 0 }}>{emoji}</div>
    );
  return (
    <img src={src} alt="" loading="lazy" onError={() => setKo(true)}
      style={{ width: size, height: size, objectFit: 'contain', background: '#fff', borderRadius: radius, flexShrink: 0 }} />
  );
}

export default function CatalogueStock({ produits = [], theme = 'dark', canEdit = false, onEdit, onRestock, onAdd, onDelete }) {
  const dark = theme !== 'light';
  const C = palette(dark);

  const [q, setQ] = useState('');
  const [fam, setFam] = useState('');
  const [sf, setSf] = useState('');
  const [marque, setMarque] = useState('');
  const [statut, setStatut] = useState('');
  const [tri, setTri] = useState('code');
  const [vue, setVue] = useState('grille');
  const [limite, setLimite] = useState(PAGE);
  const [detail, setDetail] = useState(null);

  useEffect(() => setLimite(PAGE), [q, fam, sf, marque, statut, tri, vue]);

  const famInfo = (code) => FAMILLES.find((f) => f.code === code);

  // Comptages (sur toute la liste, pour les pastilles)
  const compteFam = useMemo(() => {
    const m = {};
    produits.forEach((p) => { const f = familleDe(p); m[f] = (m[f] || 0) + 1; });
    return m;
  }, [produits]);
  const compteSf = useMemo(() => {
    const m = {};
    produits.forEach((p) => { const f = sousFamilleDe(p); m[f] = (m[f] || 0) + 1; });
    return m;
  }, [produits]);

  const marques = useMemo(() => {
    const s = new Set();
    produits.forEach((p) => (p.marque || '').split('/').forEach((m) => m.trim() && s.add(m.trim())));
    return [...s].sort((a, b) => a.localeCompare(b));
  }, [produits]);

  const kpis = useMemo(() => {
    let unites = 0, bas = 0, rupture = 0, valeur = 0;
    produits.forEach((p) => {
      unites += Number(p.quantiteStock) || 0;
      valeur += (Number(p.quantiteStock) || 0) * (Number(p.prixVente) || 0);
      const e = etat(p).cle;
      if (e === 'bas') bas++;
      if (e === 'rupture') rupture++;
    });
    return { refs: produits.length, unites, bas, rupture, valeur };
  }, [produits]);

  const liste = useMemo(() => {
    const mots = norm(q).split(/\s+/).filter(Boolean);
    let r = produits.filter((p) => {
      if (fam && familleDe(p) !== fam) return false;
      if (sf && sousFamilleDe(p) !== sf) return false;
      if (marque && !norm(p.marque).includes(norm(marque))) return false;
      if (statut && etat(p).cle !== statut) return false;
      if (mots.length) {
        const meule = norm([p.nom, p.designation, p.description, p.marque, p.reference, p.referencePowertech, p.emplacement,
          famInfo(familleDe(p))?.nom, SOUS_FAMILLES.find((s) => s.code === sousFamilleDe(p))?.nom].join(' '));
        if (!mots.every((m) => meule.includes(m))) return false;
      }
      return true;
    });
    const cmp = {
      code: (a, b) => String(a.referencePowertech).localeCompare(String(b.referencePowertech), 'fr', { numeric: true }),
      nom: (a, b) => String(a.designation || a.nom).localeCompare(String(b.designation || b.nom), 'fr'),
      qteAsc: (a, b) => (a.quantiteStock || 0) - (b.quantiteStock || 0),
      qteDesc: (a, b) => (b.quantiteStock || 0) - (a.quantiteStock || 0),
      marque: (a, b) => String(a.marque).localeCompare(String(b.marque), 'fr'),
      empl: (a, b) => String(a.emplacement).localeCompare(String(b.emplacement), 'fr', { numeric: true }),
    }[tri];
    return [...r].sort(cmp);
    // eslint-disable-next-line
  }, [produits, q, fam, sf, marque, statut, tri]);

  const sousListe = SOUS_FAMILLES.filter((s) => s.famille === fam);
  const reset = () => { setQ(''); setFam(''); setSf(''); setMarque(''); setStatut(''); };
  const filtresActifs = q || fam || sf || marque || statut;

  const exporterCsv = () => {
    const ent = ['Code', 'Famille', 'Sous-famille', 'Désignation', 'Marque', 'Réf. constructeur', 'Emplacement', 'Quantité'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lignes = liste.map((p) => [p.referencePowertech, famInfo(familleDe(p))?.court,
      SOUS_FAMILLES.find((s) => s.code === sousFamilleDe(p))?.nom, p.designation || p.nom, p.marque, p.reference, p.emplacement, p.quantiteStock]);
    const csv = '\uFEFF' + [ent, ...lignes].map((l) => l.map(esc).join(';')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `stock-powertech-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const chip = (actif, couleur = ORANGE) => ({
    display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 999, cursor: 'pointer',
    border: `1px solid ${actif ? couleur : C.border}`, background: actif ? `${couleur}22` : C.card,
    color: actif ? couleur : C.text, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0, transition: 'all .15s',
  });
  const champ = {
    maxWidth: '100%', background: C.card, color: C.text, border: `1px solid ${C.border}`, borderRadius: 12, padding: '10px 12px',
    fontSize: 13, outline: 'none', fontFamily: 'inherit',
  };

  const Jauge = ({ p }) => {
    const e = etat(p);
    const q2 = Number(p.quantiteStock) || 0;
    const pct = Math.min(100, (q2 / Math.max(1, (Number(p.seuilAlerte) || 1) * 5)) * 100);
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 5 }}>
          <span style={{ fontSize: 20, fontWeight: 800, color: C.text }}>{q2}</span>
          <span style={{ fontSize: 11, fontWeight: 700, color: e.couleur, background: `${e.couleur}1f`, padding: '2px 8px', borderRadius: 999 }}>{e.label}</span>
        </div>
        <div style={{ height: 5, borderRadius: 9, background: C.card2, overflow: 'hidden' }}>
          <div style={{ width: `${q2 > 0 ? Math.max(8, pct) : 0}%`, height: '100%', background: e.couleur, borderRadius: 9 }} />
        </div>
      </div>
    );
  };

  const Carte = ({ p }) => {
    const f = famInfo(familleDe(p));
    return (
      <div onClick={() => setDetail(p)} className="ct-carte"
        style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 18, overflow: 'hidden', cursor: 'pointer',
          boxShadow: C.shadow, display: 'flex', flexDirection: 'column', transition: 'transform .15s, border-color .15s' }}>
        <div style={{ height: 4, background: f?.couleur || ORANGE }} />
        <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
          <div style={{ display: 'flex', gap: 12 }}>
            <Photo code={p.referencePowertech} size={84} couleur={f?.couleur} emoji={f?.icone} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: .4, color: f?.couleur || ORANGE }}>{p.referencePowertech}</span>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: C.text, lineHeight: 1.3, marginTop: 3,
                display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                {p.designation || p.nom}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {p.marque && p.marque !== 'DIVERS' && (
              <span style={{ fontSize: 11, fontWeight: 600, color: C.sub, background: C.card2, padding: '3px 9px', borderRadius: 8 }}>{p.marque}</span>
            )}
            {p.emplacement && (
              <span style={{ fontSize: 11, fontWeight: 600, color: C.sub, background: C.card2, padding: '3px 9px', borderRadius: 8 }}>📍 {p.emplacement}</span>
            )}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: C.card2, borderRadius: 10, padding: '7px 10px' }}>
            <span style={{ fontSize: 11, color: C.sub, fontWeight: 600 }}>Prix de vente</span>
            <span style={{ fontSize: 13.5, fontWeight: 800, color: ORANGE }}>{prixTxt(p)}</span>
          </div>
          <div style={{ marginTop: 'auto' }}><Jauge p={p} /></div>
        </div>
      </div>
    );
  };

  const Ligne = ({ p }) => {
    const f = famInfo(familleDe(p));
    const e = etat(p);
    return (
      <tr onClick={() => setDetail(p)} style={{ cursor: 'pointer', borderTop: `1px solid ${C.border}` }}>
        <td style={{ padding: '8px 12px' }}><Photo code={p.referencePowertech} size={44} radius={8} couleur={f?.couleur} emoji={f?.icone} /></td>
        <td style={{ padding: '8px 12px', fontWeight: 800, color: f?.couleur, fontSize: 12, whiteSpace: 'nowrap' }}>{p.referencePowertech}</td>
        <td style={{ padding: '8px 12px', color: C.text, fontSize: 13, fontWeight: 600, minWidth: 260 }}>{p.designation || p.nom}</td>
        <td style={{ padding: '8px 12px', color: C.sub, fontSize: 12 }}>{p.marque}</td>
        <td style={{ padding: '8px 12px', color: C.sub, fontSize: 12, whiteSpace: 'nowrap' }}>{p.emplacement}</td>
        <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700, color: ORANGE, whiteSpace: 'nowrap' }}>{prixTxt(p)}</td>
        <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 800, color: C.text }}>{p.quantiteStock}</td>
        <td style={{ padding: '8px 12px' }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: e.couleur, background: `${e.couleur}1f`, padding: '3px 9px', borderRadius: 999, whiteSpace: 'nowrap' }}>{e.label}</span>
        </td>
      </tr>
    );
  };

  const Kpi = ({ titre, valeur, couleur, icone }) => (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: '14px 16px', display: 'flex', gap: 12, alignItems: 'center', boxShadow: C.shadow, minWidth: 0 }}>
      <div style={{ width: 42, height: 42, borderRadius: 12, display: 'grid', placeItems: 'center', background: `${couleur}22`, fontSize: 20 }}>{icone}</div>
      <div>
        <div style={{ fontSize: 22, fontWeight: 800, color: C.text, lineHeight: 1, overflowWrap: 'anywhere' }}>{valeur}</div>
        <div style={{ fontSize: 12, color: C.sub, marginTop: 4 }}>{titre}</div>
      </div>
    </div>
  );

  return (
    <div style={{ color: C.text, fontFamily: 'inherit', width: '100%', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box', contain: 'inline-size' }}>
      <style>{`.ct-carte:hover{transform:translateY(-3px);border-color:${ORANGE}!important}
        .ct-scroll{scrollbar-width:thin}.ct-scroll::-webkit-scrollbar{height:6px}.ct-scroll::-webkit-scrollbar-thumb{background:${C.border};border-radius:9px}`}</style>

      {/* KPI */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(190px,100%),1fr))', gap: 12, marginBottom: 18 }}>
        <Kpi titre="Références" valeur={kpis.refs} couleur={ORANGE} icone="📦" />
        <Kpi titre="Unités en stock" valeur={kpis.unites.toLocaleString('fr-FR')} couleur="#22c55e" icone="🧮" />
        <Kpi titre="Stock bas" valeur={kpis.bas} couleur="#f59e0b" icone="⚠️" />
        <Kpi titre="Ruptures" valeur={kpis.rupture} couleur="#ef4444" icone="⛔" />
        <Kpi titre="Valeur du stock (FCFA)" valeur={kpis.valeur.toLocaleString('fr-FR')} couleur="#3b82f6" icone="💰" />
      </div>

      {/* Recherche + actions */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14, maxWidth: '100%' }}>
        <div style={{ position: 'relative', flex: '1 1 260px', minWidth: 0 }}>
          <span style={{ position: 'absolute', left: 14, top: 10, opacity: .6 }}>🔎</span>
          <input value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher : désignation, marque, code, référence, emplacement…"
            style={{ ...champ, width: '100%', minWidth: 0, boxSizing: 'border-box', paddingLeft: 40, height: 40 }} />
        </div>
        <select value={marque} onChange={(e) => setMarque(e.target.value)} style={champ}>
          <option value="">Toutes les marques</option>
          {marques.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <select value={statut} onChange={(e) => setStatut(e.target.value)} style={champ}>
          <option value="">Tous les états</option>
          <option value="ok">En stock</option>
          <option value="bas">Stock bas</option>
          <option value="rupture">Rupture</option>
        </select>
        <select value={tri} onChange={(e) => setTri(e.target.value)} style={champ}>
          <option value="code">Tri : code</option>
          <option value="nom">Tri : nom A→Z</option>
          <option value="marque">Tri : marque</option>
          <option value="empl">Tri : emplacement</option>
          <option value="qteAsc">Tri : quantité ↑</option>
          <option value="qteDesc">Tri : quantité ↓</option>
        </select>
        <div style={{ display: 'flex', border: `1px solid ${C.border}`, borderRadius: 12, overflow: 'hidden' }}>
          {[['grille', '▦'], ['tableau', '☰']].map(([k, ic]) => (
            <button key={k} onClick={() => setVue(k)} title={k}
              style={{ border: 'none', padding: '0 14px', cursor: 'pointer', fontSize: 16, background: vue === k ? ORANGE : C.card, color: vue === k ? '#fff' : C.text }}>{ic}</button>
          ))}
        </div>
        <button onClick={exporterCsv} style={{ ...champ, cursor: 'pointer', fontWeight: 600 }}>⬇ CSV</button>
        {canEdit && onAdd && (
          <button onClick={onAdd} style={{ border: 'none', borderRadius: 12, padding: '0 18px', cursor: 'pointer', background: ORANGE, color: '#fff', fontWeight: 700 }}>＋ Produit</button>
        )}
      </div>

      {/* Familles */}
      <div className="ct-scroll" style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8, width: '100%', maxWidth: '100%', minWidth: 0 }}>
        <div style={chip(!fam)} onClick={() => { setFam(''); setSf(''); }}>✨ Tout <b>{produits.length}</b></div>
        {FAMILLES.map((f) => (
          <div key={f.code} style={chip(fam === f.code, f.couleur)} onClick={() => { setFam(fam === f.code ? '' : f.code); setSf(''); }}>
            <span>{f.icone}</span>{f.court}<b style={{ opacity: .75 }}>{compteFam[f.code] || 0}</b>
          </div>
        ))}
      </div>
      {fam && (
        <div className="ct-scroll" style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '4px 0 8px', width: '100%', maxWidth: '100%', minWidth: 0 }}>
          <div style={{ ...chip(!sf, famInfo(fam)?.couleur), padding: '6px 12px', fontSize: 12 }} onClick={() => setSf('')}>Toutes</div>
          {sousListe.map((s) => (
            <div key={s.code} style={{ ...chip(sf === s.code, famInfo(fam)?.couleur), padding: '6px 12px', fontSize: 12, opacity: compteSf[s.code] ? 1 : .45 }}
              onClick={() => setSf(sf === s.code ? '' : s.code)}>
              {s.nom}<b style={{ opacity: .75 }}>{compteSf[s.code] || 0}</b>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '10px 2px 14px', color: C.sub, fontSize: 13 }}>
        <span><b style={{ color: C.text }}>{liste.length}</b> produit{liste.length > 1 ? 's' : ''}
          {fam && <> · {famInfo(fam)?.court}</>}{sf && <> › {SOUS_FAMILLES.find((s) => s.code === sf)?.nom}</>}</span>
        {filtresActifs && <span onClick={reset} style={{ color: ORANGE, cursor: 'pointer', fontWeight: 700 }}>✕ Effacer les filtres</span>}
      </div>

      {liste.length === 0 && (
        <div style={{ textAlign: 'center', padding: '60px 20px', color: C.sub, background: C.card, border: `1px dashed ${C.border}`, borderRadius: 18 }}>
          <div style={{ fontSize: 40 }}>🔍</div>
          <div style={{ fontWeight: 700, color: C.text, marginTop: 6 }}>Aucun produit trouvé</div>
          <div style={{ fontSize: 13, marginTop: 4 }}>Essayez un autre mot ou effacez les filtres.</div>
        </div>
      )}

      {vue === 'grille' && liste.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(min(270px,100%),1fr))', gap: 14 }}>
          {liste.slice(0, limite).map((p) => <Carte key={p.id ?? p.referencePowertech} p={p} />)}
        </div>
      )}
      {vue === 'tableau' && liste.length > 0 && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: C.sub, fontSize: 11, textTransform: 'uppercase', letterSpacing: .5 }}>
                {['', 'Code', 'Désignation', 'Marque', 'Empl.', 'Prix (FCFA)', 'Qté', 'État'].map((h, i) => (
                  <th key={i} style={{ padding: '10px 12px', textAlign: h === 'Qté' || h.startsWith('Prix') ? 'right' : 'left' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>{liste.slice(0, limite).map((p) => <Ligne key={p.id ?? p.referencePowertech} p={p} />)}</tbody>
          </table>
        </div>
      )}
      {liste.length > limite && (
        <div style={{ textAlign: 'center', marginTop: 18 }}>
          <button onClick={() => setLimite(limite + PAGE)}
            style={{ border: `1px solid ${ORANGE}`, background: 'transparent', color: ORANGE, borderRadius: 12, padding: '10px 22px', fontWeight: 700, cursor: 'pointer' }}>
            Afficher plus ({liste.length - limite} restants)
          </button>
        </div>
      )}

      {/* Fiche produit */}
      {detail && (() => {
        const p = detail; const f = famInfo(familleDe(p)); const s = SOUS_FAMILLES.find((x) => x.code === sousFamilleDe(p)); const e = etat(p);
        const lig = (k, v) => v ? (
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '9px 0', borderTop: `1px solid ${C.border}`, fontSize: 13 }}>
            <span style={{ color: C.sub }}>{k}</span><span style={{ color: C.text, fontWeight: 600, textAlign: 'right' }}>{v}</span>
          </div>) : null;
        return (
          <div onClick={() => setDetail(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.6)', zIndex: 1000, display: 'flex', justifyContent: 'flex-end' }}>
            <div onClick={(ev) => ev.stopPropagation()}
              style={{ width: 'min(460px,100%)', height: '100%', overflowY: 'auto', background: C.bg, borderLeft: `1px solid ${C.border}`, padding: 22 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 800, color: f?.couleur, fontSize: 13 }}>{f?.icone} {f?.court} › {s?.nom}</span>
                <button onClick={() => setDetail(null)} style={{ border: 'none', background: C.card, color: C.text, width: 34, height: 34, borderRadius: 10, cursor: 'pointer', fontSize: 16 }}>✕</button>
              </div>
              <div style={{ display: 'grid', placeItems: 'center', margin: '18px 0' }}>
                <Photo code={p.referencePowertech} grand size={300} radius={18} couleur={f?.couleur} emoji={f?.icone} />
              </div>
              <div style={{ fontSize: 12, fontWeight: 800, color: f?.couleur }}>{p.referencePowertech}</div>
              <h2 style={{ margin: '4px 0 6px', fontSize: 19, lineHeight: 1.3, color: C.text }}>{p.designation || p.nom}</h2>
              {p.description && p.description !== p.designation && <div style={{ color: C.sub, fontSize: 13, fontStyle: 'italic', marginBottom: 14 }}>{p.description}</div>}
              <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 16, marginBottom: 14 }}>
                <Jauge p={p} />
                <div style={{ color: C.sub, fontSize: 12, marginTop: 8 }}>Seuil d'alerte : {p.seuilAlerte ?? 1} · état : <b style={{ color: e.couleur }}>{e.label}</b></div>
              </div>
              <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: '4px 16px 8px' }}>
                {lig('Marque / fournisseur', p.marque)}
                {lig('Réf. constructeur', p.reference)}
                {lig('Emplacement', p.emplacement)}
                {lig('Famille', f?.nom)}
                {lig('Sous-famille', s?.nom)}
                {lig('Prix de vente', prixTxt(p))}
              </div>
              {canEdit && (
                <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
                  {onRestock && <button onClick={() => { onRestock(p); setDetail(null); }} style={{ flex: 1, border: 'none', borderRadius: 12, padding: 12, background: ORANGE, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>📥 Réapprovisionner</button>}
                  {onEdit && <button onClick={() => { onEdit(p); setDetail(null); }} style={{ flex: 1, border: `1px solid ${C.border}`, borderRadius: 12, padding: 12, background: C.card, color: C.text, fontWeight: 700, cursor: 'pointer' }}>✏️ Modifier</button>}
                  {onDelete && <button onClick={() => { onDelete(p); setDetail(null); }} style={{ border: 'none', borderRadius: 12, padding: '12px 14px', background: '#ef4444', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>🗑️</button>}
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}

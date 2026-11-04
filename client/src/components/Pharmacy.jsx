// src/pages/Pharmacy.jsx
import { useCallback, useEffect, useMemo, useState } from 'react';

// ── Config: adjust these two to match your project ──────────────
const API = 'http://localhost:5000/api/pharmacy';
const getToken = () => localStorage.getItem('token');
// ────────────────────────────────────────────────────────────────

const CATEGORY_LABEL = {
  antibiotic: 'Antibiotics',
  antiparasitic: 'Anticoccidials & antiparasitics',
  vitamin: 'Vitamins & supplements',
  vaccine: 'Vaccines',
  disinfectant: 'Disinfectants',
  other: 'Other',
};

async function api(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`,
      ...options.headers,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.message || 'Request failed');
  return data;
}

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB') : '-');

export default function Pharmacy() {
  const [tab, setTab] = useState('catalog');
  const [catalog, setCatalog] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [imports, setImports] = useState([]);
  const [stats, setStats] = useState(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  const [selected, setSelected] = useState(null); // medicine being imported
  const [qty, setQty] = useState('');
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState('');
  const [notice, setNotice] = useState(null); // { type: 'ok' | 'error', text }

  const loadAll = useCallback(async () => {
    try {
      const [c, i, h, s] = await Promise.all([
        api('/catalog'),
        api('/inventory'),
        api('/imports'),
        api('/stats'),
      ]);
      setCatalog(c);
      setInventory(i);
      setImports(h);
      setStats(s);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const matches = useCallback((med) => {
    if (!med) return false;
    const q = search.trim();
    return (
      (!category || med.category === category) &&
      (!q || med.name.toLowerCase().includes(q.toLowerCase()) || med.nameAr.includes(q))
    );
  }, [search, category]);

  const catalogRows = useMemo(() => catalog.filter(matches), [catalog, matches]);
  const inventoryRows = useMemo(() => inventory.filter((i) => matches(i.medicine)), [inventory, matches]);

  const openImport = (med) => { setSelected(med); setQty(''); setModalError(''); };
  const closeImport = () => { if (!busy) setSelected(null); };

  async function submitImport(e) {
    e.preventDefault();
    setBusy(true);
    setModalError('');
    try {
      await api('/import', {
        method: 'POST',
        body: JSON.stringify({ medicine: selected._id, quantity: Number(qty) }),
      });
      setNotice({ type: 'ok', text: `Imported ${qty} ${selected.unit} of ${selected.name} to the farm.` });
      setSelected(null);
      setQty('');
      await loadAll();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const qtyNum = Number(qty);
  const qtyInvalid = !qty || qtyNum <= 0 || (selected && qtyNum > selected.quantity);

  return (
    <div className="ph">
      <style>{css}</style>

      <header className="ph-head">
        <h1>Pharmacy</h1>
        <p>Import medicines from the agriculture pharmacy to the farm.</p>
      </header>

      {stats && (
        <section className="ph-stats">
          <div><b>{stats.total}</b><span>Medicines on farm</span></div>
          <div className={stats.lowStock ? 'warn' : ''}><b>{stats.lowStock}</b><span>Low stock</span></div>
          <div className={stats.expiringSoon ? 'warn' : ''}><b>{stats.expiringSoon}</b><span>Expiring in 30 days</span></div>
          <div><b>{stats.pendingRx}</b><span>Pending prescriptions</span></div>
        </section>
      )}

      {notice && (
        <div className={`ph-notice ${notice.type}`} role="status">
          <span>{notice.text}</span>
          <button onClick={() => setNotice(null)} aria-label="Dismiss">×</button>
        </div>
      )}

      <nav className="ph-tabs">
        {[
          ['catalog', 'Pharmacy catalog'],
          ['inventory', 'Farm inventory'],
          ['history', 'Import history'],
        ].map(([key, label]) => (
          <button key={key} className={tab === key ? 'on' : ''} onClick={() => setTab(key)}>{label}</button>
        ))}
      </nav>

      {tab !== 'history' && (
        <div className="ph-filters">
          <input
            type="search"
            placeholder="Search by English or Arabic name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      )}

      {/* ── Catalog ── */}
      {tab === 'catalog' && (
        <div className="ph-table">
          <table>
            <thead>
              <tr><th>Medicine</th><th>Category</th><th>In pharmacy</th><th>Price / unit</th><th>Expires</th><th></th></tr>
            </thead>
            <tbody>
              {catalogRows.map((m) => (
                <tr key={m._id} className={m.available ? '' : 'dim'}>
                  <td><div>{m.name}</div><small dir="rtl">{m.nameAr}</small></td>
                  <td>{CATEGORY_LABEL[m.category]}</td>
                  <td>{m.quantity} {m.unit}</td>
                  <td>{m.pricePerUnit}</td>
                  <td>{fmtDate(m.expiryDate)}</td>
                  <td className="act">
                    {m.available
                      ? <button className="primary" onClick={() => openImport(m)}>Import</button>
                      : <span className="badge bad">{m.quantity > 0 ? 'Expired' : 'Out of stock'}</span>}
                  </td>
                </tr>
              ))}
              {!catalogRows.length && <tr><td colSpan="6" className="empty">No medicines match your search.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Farm inventory ── */}
      {tab === 'inventory' && (
        <div className="ph-table">
          <table>
            <thead>
              <tr><th>Medicine</th><th>Category</th><th>On farm</th><th>Expires</th><th>Status</th></tr>
            </thead>
            <tbody>
              {inventoryRows.map((i) => (
                <tr key={i._id}>
                  <td><div>{i.medicine.name}</div><small dir="rtl">{i.medicine.nameAr}</small></td>
                  <td>{CATEGORY_LABEL[i.medicine.category]}</td>
                  <td>{i.quantity} {i.medicine.unit}</td>
                  <td>{fmtDate(i.medicine.expiryDate)}</td>
                  <td>
                    {i.expired && <span className="badge bad">Expired</span>}
                    {!i.expired && i.expiringSoon && <span className="badge warn">Expiring soon</span>}
                    {i.lowStock && <span className="badge warn">Low stock</span>}
                    {!i.expired && !i.expiringSoon && !i.lowStock && <span className="badge ok">OK</span>}
                  </td>
                </tr>
              ))}
              {!inventoryRows.length && (
                <tr><td colSpan="5" className="empty">
                  {inventory.length ? 'No medicines match your search.' : 'Nothing on the farm yet. Import medicines from the pharmacy catalog.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Import history ── */}
      {tab === 'history' && (
        <div className="ph-table">
          <table>
            <thead>
              <tr><th>Date</th><th>Medicine</th><th>Quantity</th><th>Imported by</th></tr>
            </thead>
            <tbody>
              {imports.map((r) => (
                <tr key={r._id}>
                  <td>{fmtDate(r.createdAt)}</td>
                  <td><div>{r.medicine?.name}</div><small dir="rtl">{r.medicine?.nameAr}</small></td>
                  <td>{r.quantity} {r.medicine?.unit}</td>
                  <td>{r.vet?.name || '-'}</td>
                </tr>
              ))}
              {!imports.length && <tr><td colSpan="4" className="empty">No imports yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Import dialog ── */}
      {selected && (
        <div className="ph-backdrop" onClick={closeImport}>
          <form className="ph-modal" onClick={(e) => e.stopPropagation()} onSubmit={submitImport}>
            <h2>Import to farm</h2>
            <p className="ph-modal-name">{selected.name}<small dir="rtl">{selected.nameAr}</small></p>
            <p className="ph-muted">Available in pharmacy: {selected.quantity} {selected.unit}</p>

            <label htmlFor="ph-qty">Quantity ({selected.unit})</label>
            <input
              id="ph-qty"
              type="number"
              min="1"
              max={selected.quantity}
              step="any"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              autoFocus
            />
            {qty && qtyNum > selected.quantity && (
              <p className="ph-error">Only {selected.quantity} {selected.unit} available.</p>
            )}
            {modalError && <p className="ph-error">{modalError}</p>}

            <div className="ph-modal-actions">
              <button type="button" onClick={closeImport} disabled={busy}>Cancel</button>
              <button type="submit" className="primary" disabled={busy || qtyInvalid}>
                {busy ? 'Importing…' : 'Import to farm'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

const css = `
.ph { --ink:#1d2a24; --muted:#6b7a72; --line:#dde3dd; --bg:#f6f8f5; --accent:#1f6b4f; --warn:#a96a10; --bad:#a8362d; --ok:#1f6b4f;
  max-width:1100px; margin:0 auto; padding:24px 16px 48px; color:var(--ink); }
.ph h1 { margin:0; font-size:1.6rem; }
.ph-head p { margin:4px 0 20px; color:var(--muted); }

.ph-stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); border:1px solid var(--line); border-radius:8px; background:#fff; margin-bottom:16px; }
.ph-stats div { padding:14px 16px; border-right:1px solid var(--line); display:flex; flex-direction:column; gap:2px; }
.ph-stats div:last-child { border-right:0; }
.ph-stats b { font-size:1.5rem; }
.ph-stats span { color:var(--muted); font-size:.85rem; }
.ph-stats .warn b { color:var(--warn); }

.ph-notice { display:flex; justify-content:space-between; align-items:center; gap:12px; padding:10px 14px; border-radius:8px; margin-bottom:16px; font-size:.95rem; }
.ph-notice.ok { background:#e6f2ec; color:#164d38; }
.ph-notice.error { background:#fbe9e7; color:#7d2720; }
.ph-notice button { background:none; border:0; font-size:1.2rem; cursor:pointer; color:inherit; }

.ph-tabs { display:flex; gap:4px; border-bottom:1px solid var(--line); margin-bottom:16px; overflow-x:auto; }
.ph-tabs button { background:none; border:0; padding:10px 14px; font:inherit; color:var(--muted); cursor:pointer; border-bottom:2px solid transparent; margin-bottom:-1px; white-space:nowrap; }
.ph-tabs button.on { color:var(--ink); border-bottom-color:var(--accent); font-weight:600; }

.ph-filters { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px; }
.ph-filters input, .ph-filters select, .ph-modal input { font:inherit; padding:9px 12px; border:1px solid var(--line); border-radius:6px; background:#fff; color:var(--ink); }
.ph-filters input { flex:1 1 260px; }

.ph-table { overflow-x:auto; border:1px solid var(--line); border-radius:8px; background:#fff; }
.ph table { width:100%; border-collapse:collapse; min-width:640px; }
.ph th, .ph td { text-align:left; padding:10px 14px; border-bottom:1px solid var(--line); vertical-align:middle; }
.ph th { font-weight:600; font-size:.85rem; color:var(--muted); background:var(--bg); }
.ph tr:last-child td { border-bottom:0; }
.ph td small { display:block; color:var(--muted); }
.ph tr.dim td { color:var(--muted); }
.ph td.act { text-align:right; }
.ph td.empty { text-align:center; color:var(--muted); padding:28px; }

.ph button { font:inherit; padding:8px 14px; border-radius:6px; border:1px solid var(--line); background:#fff; color:var(--ink); cursor:pointer; }
.ph button.primary { background:var(--accent); border-color:var(--accent); color:#fff; }
.ph button:disabled { opacity:.5; cursor:not-allowed; }
.ph button:focus-visible, .ph input:focus-visible, .ph select:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }

.badge { display:inline-block; padding:2px 8px; border-radius:999px; font-size:.8rem; margin-right:4px; }
.badge.ok { background:#e6f2ec; color:var(--ok); }
.badge.warn { background:#fbf0dc; color:var(--warn); }
.badge.bad { background:#fbe9e7; color:var(--bad); }

.ph-backdrop { position:fixed; inset:0; background:rgba(20,30,25,.45); display:flex; align-items:center; justify-content:center; padding:16px; z-index:50; }
.ph-modal { background:#fff; border-radius:10px; padding:22px; width:100%; max-width:400px; display:flex; flex-direction:column; gap:6px; }
.ph-modal h2 { margin:0 0 4px; font-size:1.2rem; }
.ph-modal-name { margin:0; font-weight:600; }
.ph-modal-name small { display:block; font-weight:400; color:var(--muted); }
.ph-muted { margin:0 0 10px; color:var(--muted); font-size:.9rem; }
.ph-modal label { font-size:.9rem; }
.ph-error { margin:0; color:var(--bad); font-size:.9rem; }
.ph-modal-actions { display:flex; justify-content:flex-end; gap:8px; margin-top:14px; }
`;
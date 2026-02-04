import React, { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api.js";

const Row = React.memo(function Row({ r, isAdmin, users }) {
  return (
    <tr key={r.id}>
      {isAdmin && (
        <td className="small-muted">
          {users.find(u => u.id === r.user_id)?.name || `User ${r.user_id}`}
        </td>
      )}
      <td className="mono">{r.opened_at || r.created_at}</td>
      <td>{r.asset}</td>
      <td className={`trade-type ${r.side}`}>{r.side}</td>
      <td className="mono">{r.qty}</td>
      <td className="mono">{r.entry_price}</td>
      <td className="mono">{r.exit_price ?? '—'}</td>
      <td className="mono" style={{ color: (Number(r.profit_loss||0) >= 0 ? 'var(--positive)' : 'var(--negative)') }}>
        {r.profit_loss ?? '—'}
      </td>
    </tr>
  );
});

export default function HistoryPanel({ hours = 24, title = "Last 24h Trades", isAdmin = false, userId = null }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(userId);

  const load = async (h, uid = selectedUserId) => {
    setLoading(true); setErr("");
    try {
      const endpoint = isAdmin ? '/admin/trades' : '/trades';
      const params = new URLSearchParams();
      if (h > 0) params.set('hours', h);
      if (isAdmin && uid) params.set('user_id', uid);
      
      const data = await apiRequest(`${endpoint}?${params}`);
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      setErr(e?.message || "Failed to load trades");
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    if (!isAdmin) return;
    try {
      const data = await apiRequest('/admin/users');
      setUsers(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Failed to load users:', e);
    }
  };

  useEffect(() => { 
    load(hours); 
    if (isAdmin) loadUsers();
  }, [hours, isAdmin]);

  const handleUserChange = (uid) => {
    setSelectedUserId(uid);
    load(hours, uid);
  };

  const memoRows = useMemo(() => rows, [rows]);

  return (
    <div className="glass-card history-panel">
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding: 12 }}>
        <div style={{ fontWeight: 800 }}>{title}</div>
        <div style={{ display:'flex', gap:8 }}>
          {isAdmin && (
            <select 
              className="btn small glass" 
              value={selectedUserId || ''} 
              onChange={(e) => handleUserChange(e.target.value || null)}
              style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)' }}
            >
              <option value="">All Users</option>
              {users.map(u => (
                <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
              ))}
            </select>
          )}
          <button className="btn small glass" onClick={() => load(24)}>24h</button>
          <button className="btn small glass" onClick={() => load(0)}>All</button>
        </div>
      </div>
      {loading ? (
        <div className="small-muted" style={{ padding: 12 }}>Loading…</div>
      ) : err ? (
        <div className="alert error" style={{ margin: 12 }}>{err}</div>
      ) : rows.length === 0 ? (
        <div className="no-trades">No trades</div>
      ) : (
        <div className="history-table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                {isAdmin && <th>User</th>}
                <th>Time</th>
                <th>Asset</th>
                <th>Side</th>
                <th>Qty</th>
                <th>Entry</th>
                <th>Exit</th>
                <th>PnL</th>
              </tr>
            </thead>
            <tbody>
              {memoRows.map((r) => (
                <Row key={r.id} r={r} isAdmin={isAdmin} users={users} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}



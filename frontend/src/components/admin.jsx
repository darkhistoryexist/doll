import React, { useEffect, useState } from 'react';
import { apiRequest } from '../services/api.js';

export default function Admin() {
  const [items, setItems] = useState([]);
  const [users, setUsers] = useState([]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setItems(await apiRequest('/admin/credentials'));
      setUsers(await apiRequest('/admin/users'));
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => { load(); }, []);

  async function addItem(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiRequest('/admin/credentials', { method: 'POST', body: { email, password } });
      setEmail('');
      setPassword('');
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function updateItem(id, patch) {
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/admin/credentials/${id}`, { method: 'PUT', body: patch });
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(id) {
    if (!confirm('Delete this credential?')) return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/admin/credentials/${id}`, { method: 'DELETE' });
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function revokeUser(id) {
    if (!confirm('Revoke all sessions for this user?')) return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/admin/users/${id}/revoke`, { method: 'POST' });
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel glass-card" style={{ padding: 16 }}>
      <div className="panel-header">
        <h3 className="panel-title">Sudo: Owner Console</h3>
      </div>
      <div className="panel-body">
        {error && <div style={{ color: 'salmon', marginBottom: 8 }}>{error}</div>}

        <div className="glass-card" style={{ padding: 12, marginBottom: 12 }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Users</div>
          <div className="history-table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Email</th>
                  <th>Tier</th>
                  <th>PnL</th>
                  <th>Created</th>
                  <th>Last Login</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td className="mono">{u.id}</td>
                    <td className="mono">{u.email}</td>
                    <td>{u.vip ? <span className="badge">VIP</span> : <span className="small-muted">Newbie</span>}</td>
                    <td className="mono" style={{ color: (u.pnl ?? 0) >= 0 ? '#9ff3c5' : 'salmon' }}>{(u.pnl ?? 0).toFixed(2)}</td>
                    <td className="mono small-muted">{u.created_at}</td>
                    <td className="mono small-muted">{u.last_login ?? '—'}</td>
                    <td>
                      <button className="btn small danger" onClick={() => revokeUser(u.id)} disabled={busy}>Revoke</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <form onSubmit={addItem} className="glass-card" style={{ display: 'flex', gap: 8, marginBottom: 12, padding: 12 }}>
          <input className="input" placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="input" placeholder="Password" type="text" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button className="btn" disabled={busy}>Add</button>
        </form>

        <div className="history-table-wrap">
          <table className="history-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Email</th>
                <th>Password</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map(row => (
                <tr key={row.id}>
                  <td className="mono">{row.id}</td>
                  <td>
                    <input className="input" type="email" defaultValue={row.email} onBlur={(e) => updateItem(row.id, { email: e.target.value })} />
                  </td>
                  <td>
                    <input className="input" type="text" defaultValue={row.plain_password} onBlur={(e) => updateItem(row.id, { password: e.target.value })} />
                  </td>
                  <td>
                    <button className="btn small danger" onClick={() => removeItem(row.id)} disabled={busy}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

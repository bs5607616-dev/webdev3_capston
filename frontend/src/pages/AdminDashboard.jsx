import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useSocket } from '../context/SocketContext.jsx';
import BloodStats from '../components/BloodStats.jsx';
import { formatDate } from '../constants.js';

export default function AdminDashboard() {
  const { tick } = useSocket();

  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [filters, setFilters] = useState({ role: '', search: '' });
  const [applied, setApplied] = useState({ role: '', search: '', page: 1 });
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    try {
      setOverview(await api('/stats/overview'));
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: applied.page, limit: 10 });
      if (applied.role) params.set('role', applied.role);
      if (applied.search) params.set('search', applied.search);
      const data = await api(`/admin/users?${params.toString()}`);
      setUsers(data.users);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message);
    }
  }, [applied]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview, tick]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const applyFilters = (e) => {
    e.preventDefault();
    setApplied({ ...filters, page: 1 });
  };

  const toggleActive = async (user) => {
    try {
      await api(`/admin/users/${user._id}/status`, { method: 'PATCH', body: { isActive: !user.isActive } });
      loadUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const removeUser = async (user) => {
    if (!window.confirm(`Delete ${user.name} and all their data? This cannot be undone.`)) return;
    try {
      await api(`/admin/users/${user._id}`, { method: 'DELETE' });
      loadUsers();
      loadOverview();
    } catch (err) {
      setError(err.message);
    }
  };

  const count = (group, key) => overview?.[group]?.[key] ?? 0;

  return (
    <>
      <h1>Admin dashboard</h1>
      {error && <p className="error">{error}</p>}

      <div className="stat-row">
        <div className="stat">
          <span>{count('users', 'donor')}</span>Donors
        </div>
        <div className="stat">
          <span>{count('users', 'hospital')}</span>Hospitals
        </div>
        <div className="stat">
          <span>{count('requests', 'open')}</span>Open requests
        </div>
        <div className="stat">
          <span>{count('requests', 'fulfilled')}</span>Fulfilled
        </div>
        <div className="stat">
          <span>{count('responses', 'completed')}</span>Donations
        </div>
      </div>

      <BloodStats />

      <section className="card">
        <h2>Users</h2>

        <form className="filters" onSubmit={applyFilters}>
          <input
            placeholder="Search name or email"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
          />
          <select value={filters.role} onChange={(e) => setFilters({ ...filters, role: e.target.value })}>
            <option value="">All roles</option>
            <option value="donor">Donors</option>
            <option value="hospital">Hospitals</option>
            <option value="admin">Admins</option>
          </select>
          <button className="btn small">Filter</button>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    <span className="badge role">{u.role}</span>
                  </td>
                  <td>
                    <span className={`badge ${u.isActive ? 'success' : 'cancelled'}`}>
                      {u.isActive ? 'active' : 'deactivated'}
                    </span>
                  </td>
                  <td>{formatDate(u.createdAt)}</td>
                  <td className="actions">
                    {u.role !== 'admin' && (
                      <>
                        <button className="btn small ghost" onClick={() => toggleActive(u)}>
                          {u.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button className="btn small danger" onClick={() => removeUser(u)}>
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pager">
          <button
            className="btn small ghost"
            disabled={pagination.page <= 1}
            onClick={() => setApplied({ ...applied, page: applied.page - 1 })}
          >
            Previous
          </button>
          <span className="muted">
            Page {pagination.page} of {pagination.pages} ({pagination.total} users)
          </span>
          <button
            className="btn small ghost"
            disabled={pagination.page >= pagination.pages}
            onClick={() => setApplied({ ...applied, page: applied.page + 1 })}
          >
            Next
          </button>
        </div>
      </section>
    </>
  );
}

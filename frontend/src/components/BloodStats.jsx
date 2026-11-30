import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useSocket } from '../context/SocketContext.jsx';

// Stock (available donors) and request statistics per blood group.
// Data comes from the MongoDB aggregation endpoint GET /api/stats/blood-groups.
export default function BloodStats() {
  const { tick } = useSocket();
  const [stats, setStats] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/stats/blood-groups')
      .then((data) => setStats(data.stats))
      .catch((err) => setError(err.message));
  }, [tick]);

  return (
    <section className="card">
      <h2>Blood stock and demand</h2>
      <p className="muted small-text">
        Stock = registered donors who are available and eligible to donate today.
      </p>
      {error && <p className="error">{error}</p>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Group</th>
              <th>Available donors</th>
              <th>Registered</th>
              <th>Open requests</th>
              <th>Units pending</th>
              <th>Units fulfilled</th>
              <th>Shortage</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((row) => (
              <tr key={row.bloodGroup}>
                <td>
                  <strong>{row.bloodGroup}</strong>
                </td>
                <td>{row.availableDonors}</td>
                <td>{row.registeredDonors}</td>
                <td>{row.openRequests}</td>
                <td>{row.unitsPending}</td>
                <td>{row.unitsFulfilled}</td>
                <td className={row.shortage > 0 ? 'bad' : ''}>{row.shortage > 0 ? `-${row.shortage}` : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

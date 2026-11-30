import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import BloodStats from '../components/BloodStats.jsx';
import { BLOOD_GROUPS, URGENCY_LEVELS, formatDate, todayISO } from '../constants.js';

const emptyForm = { patientName: '', bloodGroup: '', units: 1, urgency: 'normal', city: '', neededBy: '', notes: '' };

export default function HospitalDashboard() {
  const { user } = useAuth();
  const { tick } = useSocket();

  const [form, setForm] = useState(emptyForm);
  const [requests, setRequests] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api('/stats/my-requests');
      setRequests(data.requests);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, tick]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const body = {
        patientName: form.patientName,
        bloodGroup: form.bloodGroup,
        units: Number(form.units),
        urgency: form.urgency,
        // optional fields are only sent when filled in
        ...(form.city && { city: form.city }),
        ...(form.neededBy && { neededBy: form.neededBy }),
        ...(form.notes && { notes: form.notes }),
      };
      const data = await api('/requests', { method: 'POST', body });
      setNotice(
        `Request created. ${data.matchedDonors} matching donor(s) found, ${data.notifiedOnline} alerted live right now.`
      );
      setForm(emptyForm);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Hospital dashboard</h1>

      <div className="grid two">
        <section className="card">
          <h2>Raise a blood request</h2>
          <form onSubmit={handleSubmit}>
            <label>
              Patient name
              <input name="patientName" value={form.patientName} onChange={handleChange} required />
            </label>
            <div className="grid two tight">
              <label>
                Blood group
                <select name="bloodGroup" value={form.bloodGroup} onChange={handleChange} required>
                  <option value="">Select...</option>
                  {BLOOD_GROUPS.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Units
                <input type="number" name="units" min="1" max="20" value={form.units} onChange={handleChange} required />
              </label>
            </div>
            <div className="grid two tight">
              <label>
                Urgency
                <select name="urgency" value={form.urgency} onChange={handleChange}>
                  {URGENCY_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Needed by
                <input type="date" name="neededBy" value={form.neededBy} onChange={handleChange} min={todayISO()} />
              </label>
            </div>
            <label>
              City <span className="muted">(defaults to {user.city})</span>
              <input name="city" value={form.city} onChange={handleChange} placeholder={user.city} />
            </label>
            <label>
              Notes
              <textarea name="notes" rows="2" value={form.notes} onChange={handleChange} maxLength={300} />
            </label>

            {error && <p className="error">{error}</p>}
            {notice && <p className="success">{notice}</p>}

            <button className="btn" disabled={busy}>
              {busy ? 'Sending alerts...' : 'Create request and alert donors'}
            </button>
          </form>
        </section>

        <BloodStats />
      </div>

      <section className="card">
        <h2>My requests</h2>
        {requests.length === 0 ? (
          <p className="muted">You have not raised any request yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Group</th>
                  <th>Units</th>
                  <th>Urgency</th>
                  <th>Status</th>
                  <th>Accepted</th>
                  <th>Donated</th>
                  <th>Raised</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r._id}>
                    <td>{r.patientName}</td>
                    <td>{r.bloodGroup}</td>
                    <td>
                      {r.unitsFulfilled}/{r.units}
                    </td>
                    <td>
                      <span className={`badge ${r.urgency}`}>{r.urgency}</span>
                    </td>
                    <td>
                      <span className={`badge ${r.status}`}>{r.status}</span>
                    </td>
                    <td>{r.accepted}</td>
                    <td>{r.completed}</td>
                    <td>{formatDate(r.createdAt)}</td>
                    <td>
                      <Link to={`/hospital/requests/${r._id}`}>Manage</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

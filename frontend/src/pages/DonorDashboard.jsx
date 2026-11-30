import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { BLOOD_GROUPS, formatDate, todayISO } from '../constants.js';

export default function DonorDashboard() {
  const { donor, setDonor } = useAuth();
  const { tick } = useSocket();

  const [open, setOpen] = useState({ requests: [], eligible: true, available: true, nextEligibleDate: null });
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [openData, historyData, profile] = await Promise.all([
        api('/requests/open'),
        api('/responses/mine'),
        api('/donors/me'),
      ]);
      setOpen(openData);
      setHistory(historyData.responses);
      setDonor(profile.donor);
    } catch (err) {
      setError(err.message);
    }
  }, [setDonor]);

  // Load on mount and again whenever a live event arrives
  useEffect(() => {
    load();
  }, [load, tick]);

  // Fill the profile form when the profile (re)loads from the server
  useEffect(() => {
    if (donor) {
      setForm({
        bloodGroup: donor.bloodGroup,
        city: donor.city,
        lastDonationDate: donor.lastDonationDate ? donor.lastDonationDate.slice(0, 10) : '',
        isAvailable: donor.isAvailable,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [donor?.updatedAt]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value });
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const data = await api('/donors/me', { method: 'PUT', body: form });
      setDonor(data.donor);
      setNotice('Profile updated.');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const respond = async (requestId, status) => {
    setError('');
    setNotice('');
    try {
      await api(`/requests/${requestId}/respond`, { method: 'POST', body: { status } });
      setNotice(status === 'accepted' ? 'Thank you! The hospital has been notified.' : 'Your response was saved.');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <h1>Donor dashboard</h1>
      {notice && <p className="success">{notice}</p>}
      {error && <p className="error">{error}</p>}

      <div className="grid two">
        <section className="card">
          <h2>My profile</h2>

          <p className={open.eligible && open.available ? 'success' : 'warn'}>
            {!open.available
              ? 'You are paused: you will not be alerted until you mark yourself available.'
              : open.eligible
                ? 'You are eligible to donate today.'
                : `Not eligible yet. You can donate again on ${formatDate(open.nextEligibleDate)}.`}
          </p>

          {form && (
            <form onSubmit={saveProfile}>
              <label>
                Blood group
                <select name="bloodGroup" value={form.bloodGroup} onChange={handleChange} required>
                  {BLOOD_GROUPS.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                City
                <input name="city" value={form.city} onChange={handleChange} required />
              </label>
              <label>
                Last donation date
                <input
                  type="date"
                  name="lastDonationDate"
                  value={form.lastDonationDate}
                  onChange={handleChange}
                  max={todayISO()}
                />
              </label>
              <label className="check">
                <input type="checkbox" name="isAvailable" checked={form.isAvailable} onChange={handleChange} />
                I am available to be alerted for requests
              </label>
              <button className="btn">Save profile</button>
            </form>
          )}
        </section>

        <section className="card">
          <h2>Requests that need you</h2>
          <p className="muted small-text">
            Open requests for blood group {donor?.bloodGroup} in <span className="cap">{donor?.city}</span>. New ones
            appear here instantly while you are online.
          </p>

          {open.requests.length === 0 && <p className="muted">No open requests match you right now.</p>}

          {open.requests.map((request) => (
            <article key={request._id} className={`request-item ${request.urgency}`}>
              <div className="row">
                <strong>
                  {request.units} unit(s) of {request.bloodGroup}
                </strong>
                <span className={`badge ${request.urgency}`}>{request.urgency}</span>
              </div>
              <p className="muted">
                {request.hospital?.name} &middot; <span className="cap">{request.city}</span>
                {request.hospital?.phone && <> &middot; {request.hospital.phone}</>}
              </p>
              {request.neededBy && <p className="muted">Needed by {formatDate(request.neededBy)}</p>}
              {request.notes && <p>{request.notes}</p>}

              {request.myResponse === 'completed' ? (
                <span className="badge success">Donated - thank you!</span>
              ) : (
                <div className="actions">
                  <button
                    className="btn small"
                    disabled={request.myResponse === 'accepted'}
                    onClick={() => respond(request._id, 'accepted')}
                  >
                    {request.myResponse === 'accepted' ? 'Accepted' : 'Accept'}
                  </button>
                  <button
                    className="btn small ghost"
                    disabled={request.myResponse === 'declined'}
                    onClick={() => respond(request._id, 'declined')}
                  >
                    {request.myResponse === 'declined' ? 'Declined' : 'Decline'}
                  </button>
                </div>
              )}
            </article>
          ))}
        </section>
      </div>

      <section className="card">
        <h2>My responses</h2>
        {history.length === 0 ? (
          <p className="muted">You have not responded to any request yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Hospital</th>
                  <th>Group</th>
                  <th>City</th>
                  <th>My response</th>
                  <th>Request status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item._id}>
                    <td>{item.request?.hospital?.name || 'Deleted hospital'}</td>
                    <td>{item.request?.bloodGroup}</td>
                    <td className="cap">{item.request?.city}</td>
                    <td>
                      <span className={`badge ${item.status}`}>{item.status}</span>
                    </td>
                    <td>{item.request?.status}</td>
                    <td>{formatDate(item.updatedAt)}</td>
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

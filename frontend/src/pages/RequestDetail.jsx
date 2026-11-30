import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth, homeFor } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { formatDate } from '../constants.js';

export default function RequestDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { tick } = useSocket();

  const [request, setRequest] = useState(null);
  const [matches, setMatches] = useState([]);
  const [responses, setResponses] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [req, mat, res] = await Promise.all([
        api(`/requests/${id}`),
        api(`/requests/${id}/matches`),
        api(`/requests/${id}/responses`),
      ]);
      setRequest(req.request);
      setMatches(mat.donors);
      setResponses(res.responses);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load, tick]);

  const markDonated = async (responseId) => {
    try {
      await api(`/responses/${responseId}/complete`, { method: 'PATCH' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const cancelRequest = async () => {
    if (!window.confirm('Cancel this request? Donors will no longer see it.')) return;
    try {
      await api(`/requests/${id}/cancel`, { method: 'PATCH' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!request) {
    return (
      <>
        <Link to={homeFor(user.role)}>&larr; Back</Link>
        {error ? <p className="error">{error}</p> : <p className="muted">Loading...</p>}
      </>
    );
  }

  const isOpen = request.status === 'open';

  return (
    <>
      <Link to={homeFor(user.role)}>&larr; Back to dashboard</Link>

      <div className="card">
        <div className="row">
          <h1>
            {request.units} unit(s) of {request.bloodGroup} for {request.patientName}
          </h1>
          <span className={`badge ${request.status}`}>{request.status}</span>
        </div>
        <p className="muted">
          <span className={`badge ${request.urgency}`}>{request.urgency}</span> &nbsp;
          <span className="cap">{request.city}</span> &middot; raised {formatDate(request.createdAt)}
          {request.neededBy && <> &middot; needed by {formatDate(request.neededBy)}</>}
        </p>
        <p>
          Donated: <strong>{request.unitsFulfilled}</strong> of {request.units} unit(s)
        </p>
        {request.notes && <p>{request.notes}</p>}
        {isOpen && (
          <button className="btn ghost small" onClick={cancelRequest}>
            Cancel request
          </button>
        )}
        {error && <p className="error">{error}</p>}
      </div>

      <div className="grid two">
        <section className="card">
          <h2>Donor responses ({responses.length})</h2>
          {responses.length === 0 && <p className="muted">No donor has responded yet.</p>}
          {responses.map((r) => (
            <div key={r._id} className="list-row">
              <div>
                <strong>{r.donor?.name || 'Deleted donor'}</strong>
                {r.donor?.phone && <span className="muted"> &middot; {r.donor.phone}</span>}
                <div>
                  <span className={`badge ${r.status}`}>{r.status}</span>
                  <span className="muted small-text"> {formatDate(r.updatedAt)}</span>
                </div>
              </div>
              {r.status === 'accepted' && isOpen && (
                <button className="btn small" onClick={() => markDonated(r._id)}>
                  Mark donated
                </button>
              )}
            </div>
          ))}
        </section>

        <section className="card">
          <h2>Matching donors ({matches.length})</h2>
          <p className="muted small-text">
            Same blood group and city, available, and eligible by their last donation date.
          </p>
          {matches.length === 0 && <p className="muted">No eligible donors found right now.</p>}
          {matches.map((donor) => (
            <div key={donor.id} className="list-row">
              <div>
                <strong>{donor.name}</strong>
                <div className="muted small-text">Last donated: {formatDate(donor.lastDonationDate)}</div>
              </div>
              <span className={`live ${donor.online ? 'on' : ''}`}>{donor.online ? 'Online' : 'Offline'}</span>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
